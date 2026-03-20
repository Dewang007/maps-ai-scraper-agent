from fastapi import FastAPI, BackgroundTasks, HTTPException
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
import asyncio
import json
import pandas as pd
import io

from models import CreateJobRequest, ScrapeStatus
from storage import storage
from scraper import run_scrape_job

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.post("/api/jobs")
async def create_job(req: CreateJobRequest):
    job = storage.create_job(req.prompt, req.maxPlaces, req.maxReviewsPerPlace)
    asyncio.create_task(run_scrape_job(job.id, req.prompt, req.maxPlaces, req.maxReviewsPerPlace))
    return {"id": job.id, "status": job.status}

@app.get("/api/jobs")
async def get_jobs():
    jobs = storage.get_all_jobs()
    return [
        {
            "id": j.id,
            "prompt": j.prompt,
            "status": j.status,
            "totalPlaces": j.totalPlaces,
            "totalReviews": j.totalReviews,
            "createdAt": j.createdAt,
            "completedAt": j.completedAt,
            "error": j.error
        } for j in jobs
    ]

@app.get("/api/jobs/{job_id}")
async def get_job(job_id: str):
    job = storage.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job

@app.get("/api/jobs/{job_id}/stream")
async def stream_job(job_id: str):
    job = storage.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    async def event_generator():
        last_log_index = 0
        last_status = ""
        
        while True:
            current_job = storage.get_job(job_id)
            if not current_job:
                yield f"data: {json.dumps({'type': 'error', 'message': 'Job not found'})}\n\n"
                break

            # Logs
            if len(current_job.logs) > last_log_index:
                new_logs = current_job.logs[last_log_index:]
                for log_entry in new_logs:
                    yield f"data: {json.dumps({'type': 'log', 'data': log_entry.dict()})}\n\n"
                last_log_index = len(current_job.logs)

            # Status
            if current_job.status != last_status:
                last_status = current_job.status
                yield f"data: {json.dumps({
                    'type': 'status',
                    'data': {
                        'status': current_job.status,
                        'totalPlaces': current_job.totalPlaces,
                        'totalReviews': current_job.totalReviews
                    }
                })}\n\n"

            # Completion
            if current_job.status in [ScrapeStatus.completed, ScrapeStatus.failed]:
                yield f"data: {json.dumps({
                    'type': 'complete',
                    'data': current_job.dict()
                })}\n\n"
                break

            await asyncio.sleep(0.5)

    return StreamingResponse(event_generator(), media_type="text/event-stream")

@app.get("/api/jobs/{job_id}/export")
async def export_csv(job_id: str):
    job = storage.get_job(job_id)
    if not job: raise HTTPException(status_code=404)
    if not job.reviews: raise HTTPException(status_code=400, detail="No reviews to export")

    df = pd.DataFrame([r.dict() for r in job.reviews])
    output = io.StringIO()
    df.to_csv(output, index=False)
    
    headers = {
        "Content-Disposition": f"attachment; filename=gmaps-reviews-{job_id}.csv"
    }
    return StreamingResponse(iter([output.getvalue()]), media_type="text/csv", headers=headers)

@app.get("/api/jobs/{job_id}/json")
async def export_json(job_id: str):
    job = storage.get_job(job_id)
    if not job: raise HTTPException(status_code=404)
    
    headers = {
        "Content-Disposition": f"attachment; filename=gmaps-data-{job_id}.json"
    }
    return StreamingResponse(iter([job.json(indent=2)]), media_type="application/json", headers=headers)

@app.get("/api/jobs/{job_id}/script")
async def export_script(job_id: str):
    job = storage.get_job(job_id)
    if not job or not job.generatedScript:
        raise HTTPException(status_code=404, detail="No script available")
    
    headers = {
        "Content-Disposition": f"attachment; filename=gmaps-scraper-{job_id}.js"
    }
    return StreamingResponse(iter([job.generatedScript]), media_type="application/javascript", headers=headers)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=5000)
