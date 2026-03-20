import asyncio
import json
import re
from datetime import datetime
from typing import List, Optional, Dict, Any
from playwright.async_api import async_playwright, Page, Browser
import os
from dotenv import load_dotenv

from models import ScrapeJob, ScrapeStatus, AgentLog, ScrapingPlan, Place, Review, LogType, DataType
from storage import storage
from ai_client import ai_client

load_dotenv()

def log(job_id: str, step: str, message: str, log_type: LogType = LogType.info):
    entry = AgentLog(
        timestamp=datetime.now().isoformat(),
        step=step,
        message=message,
        type=log_type
    )
    storage.add_log(job_id, entry)
    print(f"[{log_type.upper()}] [{step}] {message}")

async def create_scraping_plan(
    job_id: str,
    prompt: str,
    max_places: int,
    max_reviews_per_place: int
) -> ScrapingPlan:
    storage.update_job_status(job_id, ScrapeStatus.planning)
    log(job_id, "AI_PLANNER", f"Analyzing prompt: \"{prompt}\"", LogType.plan)

    system_prompt = f"""You are an expert AI scraping agent planner. Given a user's natural language prompt about what data they want from Google Maps, generate a structured scraping plan.

You must return ONLY valid JSON (no markdown, no explanation) with this exact structure:
{{
  "searchQuery": "the Google Maps search query to use (just the search terms)",
  "dataType": "reviews" | "listings" | "photos" | "menus" | "contact_info" | "custom",
  "maxPlaces": <number>,
  "maxReviewsPerPlace": <number>,
  "fields": ["list of data fields to extract"],
  "steps": ["human-readable description of each scraping step"]
}}

Examples:
- "Cafe Reviews in Surat" → searchQuery: "Cafes in Surat", dataType: "reviews", fields: ["placeName","reviewerName","rating","text","date"]
- "Best restaurants near Times Square with their menus" → searchQuery: "restaurants near Times Square", dataType: "menus"
- "Hotels in Mumbai with contact details" → searchQuery: "Hotels in Mumbai", dataType: "contact_info"
- "Pizza places in Delhi with customer ratings and photos" → searchQuery: "Pizza places in Delhi", dataType: "reviews"

Always set maxPlaces to {max_places} and maxReviewsPerPlace to {max_reviews_per_place}."""

    try:
        response_text = await ai_client.chat_completion(
            system=system_prompt,
            messages=[{"role": "user", "content": prompt}]
        )
        
        plan_dict = ai_client.extract_json(response_text)
        if not plan_dict:
            raise ValueError("No JSON in response")
        plan_dict["maxPlaces"] = max_places
        plan_dict["maxReviewsPerPlace"] = max_reviews_per_place
        plan = ScrapingPlan(**plan_dict)
    except Exception as e:
        log(job_id, "AI_PLANNER", f"Couldn't parse AI plan, using defaults: {str(e)}", LogType.warning)
        plan = ScrapingPlan(
            searchQuery=re.sub(r'reviews?|review', '', prompt, flags=re.IGNORECASE).strip(),
            dataType="reviews" if "review" in prompt.lower() else "listings",
            maxPlaces=max_places,
            maxReviewsPerPlace=max_reviews_per_place,
            fields=["placeName", "reviewerName", "rating", "text", "date"],
            steps=[
                "Search Google Maps for places",
                "Visit each place detail page",
                "Navigate to reviews tab",
                "Scroll and extract all reviews"
            ]
        )

    storage.set_plan(job_id, plan)
    log(job_id, "AI_PLANNER", "Plan created:", LogType.plan)
    log(job_id, "AI_PLANNER", f"  Search query: \"{plan.searchQuery}\"", LogType.plan)
    log(job_id, "AI_PLANNER", f"  Data type: {plan.dataType}", LogType.plan)
    return plan

async def search_places(
    job_id: str,
    page: Page,
    search_query: str,
    max_places: int
) -> List[Place]:
    storage.update_job_status(job_id, ScrapeStatus.searching)
    log(job_id, "SEARCH", f"Searching Google Maps for: \"{search_query}\"", LogType.info)

    await page.goto("https://www.google.com/maps/?hl=en", wait_until="domcontentloaded", timeout=30000)
    await asyncio.sleep(3)

    # Handle cookie consent
    try:
        accept_btn = page.locator('button:has-text("Accept all"), button:has-text("Accept"), form[action*="consent"] button').first
        if await accept_btn.is_visible(timeout=3000):
            await accept_btn.click()
            log(job_id, "SEARCH", "Dismissed cookie consent dialog", LogType.info)
            await asyncio.sleep(2)
    except:
        pass

    log(job_id, "SEARCH", f"Typing search query: \"{search_query}\"", LogType.info)
    try:
        search_box = page.locator('#searchboxinput')
        await search_box.wait_for(state="visible", timeout=10000)
        await search_box.fill(search_query)
        await search_box.press("Enter")
        log(job_id, "SEARCH", "Search submitted, waiting for results...", LogType.info)
    except:
        log(job_id, "SEARCH", "Search box not found, navigating directly via URL...", LogType.warning)
        url = f"https://www.google.com/maps/search/{search_query}/?hl=en"
        await page.goto(url, wait_until="domcontentloaded", timeout=30000)

    await asyncio.sleep(5)

    # Scroll to load results
    scrolls = (max_places // 5) + 2
    log(job_id, "SEARCH", f"Scrolling {scrolls} times to load {max_places} places...", LogType.info)

    for i in range(scrolls):
        await page.evaluate("""() => {
            const feed = document.querySelector('div[role="feed"]');
            if (feed) feed.scrollTop = feed.scrollHeight;
        }""")
        await asyncio.sleep(1.5)

    places_data = await page.evaluate("""(max) => {
        const results = [];
        const cards = document.querySelectorAll("div.Nv2PK");
        for (let i = 0; i < Math.min(cards.length, max); i++) {
            const card = cards[i];
            try {
                const nameEl = card.querySelector(".qBF1Pd");
                const name = nameEl?.textContent?.trim() || "";
                if (!name) continue;

                const ratingEl = card.querySelector('span[aria-label*="stars"]');
                const ratingLabel = ratingEl?.getAttribute("aria-label") || "";
                const ratingMatch = ratingLabel.match(/([\\d.]+)/);

                const reviewsEl = card.querySelector(".UY7F9");
                const reviewsText = reviewsEl?.textContent || "";
                const reviewsMatch = reviewsText.match(/([\\d,]+)/);

                const categoryEl = card.querySelector(".W4Efsd span span");
                const linkEl = card.querySelector("a.hfpxzc");
                const imgEl = card.querySelector('img[src*="googleusercontent"]');

                results.push({
                    name,
                    rating: ratingMatch ? ratingMatch[1] : undefined,
                    reviewCount: reviewsMatch ? reviewsMatch[1].replace(/,/g, "") : undefined,
                    category: categoryEl?.textContent?.trim() || undefined,
                    detailUrl: linkEl?.href || undefined,
                    image: imgEl?.src || undefined,
                });
            } catch { continue; }
        }
        return results;
    }""", max_places)

    places = [Place(**p) for p in places_data]
    
    if not places:
        log(job_id, "SEARCH", "Standard extraction found 0 results, trying fallback...", LogType.warning)
        fallback_data = await page.evaluate("""(max) => {
            const results = [];
            const allLinks = document.querySelectorAll('a.hfpxzc, a[href*="/maps/place/"]');
            const seen = new Set();
            for (const link of allLinks) {
                if (results.length >= max) break;
                const href = link.href;
                const ariaLabel = link.getAttribute('aria-label') || '';
                if (!ariaLabel || seen.has(ariaLabel)) continue;
                seen.add(ariaLabel);
                results.push({ name: ariaLabel, detailUrl: href });
            }
            return results;
        }""", max_places)
        places = [Place(**p) for p in fallback_data]

    storage.set_places(job_id, places)
    log(job_id, "SEARCH", f"Found {len(places)} places total", LogType.success)
    return places

async def extract_reviews_for_place(
    job_id: str,
    page: Page,
    place: Place,
    index: int,
    total: int,
    max_reviews: int
) -> List[Review]:
    log(job_id, "REVIEWS", f"[{index+1}/{total}] Visiting \"{place.name}\"...", LogType.info)
    if not place.detailUrl:
        return []

    try:
        await page.goto(place.detailUrl, wait_until="domcontentloaded", timeout=20000)
        await asyncio.sleep(2)

        # Click Reviews tab
        tab_clicked = False
        for sel in ['button[aria-label*="Reviews"]', 'button[data-tab-index="1"]', 'button:has-text("Reviews")']:
            try:
                tab = page.locator(sel).first
                if await tab.is_visible(timeout=3000):
                    await tab.click()
                    tab_clicked = True
                    break
            except: continue

        if not tab_clicked:
            log(job_id, "REVIEWS", f"Reviews tab not found for {place.name}", LogType.warning)
            return []

        await asyncio.sleep(2)

        # Scroll reviews
        scroll_attempts = (max_reviews // 3) + 1
        for _ in range(scroll_attempts):
            await page.evaluate("""() => {
                const containers = document.querySelectorAll(".m6QErb.DxyBCb.kA9KIf.dS8AEf");
                const reviewContainer = containers[containers.length - 1];
                if (reviewContainer) reviewContainer.scrollTop = reviewContainer.scrollHeight;
            }""")
            await asyncio.sleep(1.2)

        # Expand "More" buttons
        try:
            more_btns = page.locator('button.w8nwRe.kyuRq')
            count = await more_btns.count()
            for i in range(min(count, max_reviews)):
                try: await more_btns.nth(i).click(timeout=1000)
                except: pass
        except: pass

        reviews_data = await page.evaluate("""({ placeName, max }) => {
            const results = [];
            const els = document.querySelectorAll("div[data-review-id], div.jftiEf");
            for (let i = 0; i < Math.min(els.length, max); i++) {
                const el = els[i];
                try {
                    const nameEl = el.querySelector(".d4r55, .WNxzHc span");
                    const ratingEl = el.querySelector('span[role="img"][aria-label*="star"]');
                    const textEl = el.querySelector(".wiI7pd, .MyEned span");
                    const dateEl = el.querySelector(".rsqaWe, .DU9Pgb span");
                    const replyEl = el.querySelector(".CDe7pd .wiI7pd");

                    results.push({
                        placeName,
                        reviewerName: nameEl?.textContent?.trim() || "Anonymous",
                        rating: ratingEl?.getAttribute("aria-label")?.match(/(\\d+)/)?.[1],
                        text: textEl?.textContent?.trim() || "",
                        date: dateEl?.textContent?.trim(),
                        ownerReply: replyEl?.textContent?.trim()
                    });
                } catch { continue; }
            }
            return results;
        }""", {"placeName": place.name, "max": max_reviews})

        reviews = [Review(**r) for r in reviews_data]
        log(job_id, "REVIEWS", f"✓ Extracted {len(reviews)} reviews from \"{place.name}\"", LogType.success)
        return reviews
    except Exception as e:
        log(job_id, "REVIEWS", f"✗ Error extracting reviews from \"{place.name}\": {str(e)}", LogType.error)
        return []

async def generate_reusable_script(job_id: str, plan: ScrapingPlan, sample_html: str) -> str:
    storage.update_job_status(job_id, ScrapeStatus.generating_script)
    log(job_id, "SCRIPT_GEN", "AI generating reusable scraper script...", LogType.info)

    prompt = f"""You are an expert Playwright/Node.js developer. Generate a complete, standalone, reusable Playwright script based on:
Plan: {plan.json()}
Sample HTML: {sample_html[:2000]}

Return ONLY JavaScript code, no markdown."""

    try:
        response_text = await ai_client.chat_completion(
            messages=[{"role": "user", "content": prompt}],
            max_tokens=4096
        )
        script = response_text.strip()
        script = re.sub(r'```(?:javascript|js)?\n?', '', script).replace('```', '').strip()
        storage.set_generated_script(job_id, script)
        log(job_id, "SCRIPT_GEN", "Generated reusable script", LogType.success)
        return script
    except Exception as e:
        log(job_id, "SCRIPT_GEN", f"Failed to generate script: {str(e)}", LogType.error)
        return ""

async def run_scrape_job(job_id: str, prompt: str, max_places: int, max_reviews: int):
    async with async_playwright() as p:
        try:
            plan = await create_scraping_plan(job_id, prompt, max_places, max_reviews)
            
            log(job_id, "BROWSER", "Launching headless Chromium...", LogType.info)
            browser = await p.chromium.launch(headless=True)
            context = await browser.new_context(
                user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
            )
            page = await context.new_page()

            places = await search_places(job_id, page, plan.searchQuery, plan.maxPlaces)
            if not places:
                raise ValueError("No places found")

            sample_html = ""
            if plan.dataType == DataType.reviews:
                storage.update_job_status(job_id, ScrapeStatus.extracting_reviews)
                for i, place in enumerate(places):
                    reviews = await extract_reviews_for_place(job_id, page, place, i, len(places), plan.maxReviewsPerPlace)
                    if reviews:
                        storage.add_reviews(job_id, reviews)
                        if not sample_html:
                            sample_html = await page.evaluate("""() => document.querySelector("div[data-review-id], div.jftiEf")?.outerHTML || "" """)
                    await asyncio.sleep(1)

            await generate_reusable_script(job_id, plan, sample_html)
            storage.complete_job(job_id)
            log(job_id, "COMPLETE", "Job finished successfully", LogType.success)

        except Exception as e:
            log(job_id, "ERROR", f"Job failed: {str(e)}", LogType.error)
            storage.set_error(job_id, str(e))
            storage.update_job_status(job_id, ScrapeStatus.failed)
        finally:
            if 'browser' in locals():
                await browser.close()
