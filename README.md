# 🌍 Google Maps AI Scraper Agent

An intelligent, AI-powered Google Maps scraper that transforms natural language prompts into structured data. Just tell the agent what you're looking for (e.g., *"Best cafes in Paris with reviews"*), and let it handle the planning, searching, and extraction.

![Project Preview](https://via.placeholder.com/800x400?text=Google+Maps+Scraper+Interface)

## ✨ Key Features

- **🤖 AI Planning**: Uses Claude 3.5 Sonnet to analyze your prompt and generate a custom scraping strategy.
- **🔍 Intelligent Search**: Automatically navigates Google Maps, handles cookie consents, and finds relevance-matching places.
- **📝 Deep Review Extraction**: Drills down into place details to extract reviewer names, ratings, full text, dates, and even owner replies.
- **📜 Script Generation**: Automatically generates a standalone, reusable Playwright script for the specific extraction task.
- **📊 Multiple Export Formats**: Download your data as professional CSVs, structured JSON, or the generated JavaScript scraper.
- **⚡ Real-time Updates**: Watch the agent work in real-time with live log streaming and progress tracking.

## 🛠️ Tech Stack

### Backend

- **FastAPI**: High-performance Python web framework.
- **Playwright**: Reliable browser automation for data extraction.
- **LiteLLM**: Unified AI SDK for seamless switching between providers (Groq, OpenAI, Anthropic, Gemini).
- **Groq (Llama 3.3)**: Default high-speed AI provider for planning and script generation.
- **Pandas**: Efficient data processing and CSV export.

### Frontend

- **React + Vite**: A modern, blazing-fast frontend setup.
- **Tailwind CSS + Radix UI**: Sleek, responsive, and accessible UI components.
- **Lucide React**: Beautiful iconography.
- **TanStack Query**: Robust state management and data fetching.

## 🚀 Getting Started

### Prerequisites

- Python 3.8+
- Node.js 18+
- Anthropic API Key

### Backend Setup

1. Create a virtual environment:

   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

2. Install dependencies:

   ```bash
   pip install -r requirements.txt
   ```

3. Install Playwright browsers:

   ```bash
   playwright install chromium
   ```

4. Create a `.env` file in the root:
<!--  -->
   ```env
   # API Keys
   GROQ_API_KEY=your_groq_api_key_here
   ANTHROPIC_API_KEY=your_anthropic_api_key_here 
   OPENAI_API_KEY=your_openai_api_key_here
   
   # AI Configuration
   AI_PROVIDER=groq
   AI_MODEL=llama-3.3-70b-versatile
   ```

5. Run the server:

   ```bash
   python main.py
   ```

### Frontend Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Start the development server:

   ```bash
   npm run dev
   ```

## 📖 Usage

1. Open the web interface (default: `http://localhost:5173`).
2. Enter a natural language prompt in the search bar.
3. Use the sliders to adjust the number of places and reviews per place.
4. Click **Run Agent** and watch the logs as the AI plans and executes the scrape.
5. Once complete, explore the **Reviews**, **Places**, and **AI Plan** tabs.
6. Export your data using the download buttons.

## 📄 License

This project is licensed under the MIT License - see the `package.json` file for details.

---
Built with ❤️ by Dewang Gondaliya.
