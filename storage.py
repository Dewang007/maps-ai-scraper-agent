import uuid
from datetime import datetime
from typing import Dict, List, Optional
from models import ScrapeJob, ScrapeStatus, AgentLog, ScrapingPlan, Place, Review

class MemStorage:
    def __init__(self):
        self.jobs: Dict[str, ScrapeJob] = {}

    def create_job(self, prompt: str, max_places: int, max_reviews_per_place: int) -> ScrapeJob:
        job_id = str(uuid.uuid4())
        job = ScrapeJob(
            id=job_id,
            prompt=prompt,
            status=ScrapeStatus.pending,
            createdAt=datetime.isoformat(datetime.now()),
            totalPlaces=0,
            totalReviews=0
        )
        self.jobs[job_id] = job
        return job

    def get_job(self, job_id: str) -> Optional[ScrapeJob]:
        return self.jobs.get(job_id)

    def get_all_jobs(self) -> List[ScrapeJob]:
        return sorted(
            self.jobs.values(),
            key=lambda x: x.createdAt,
            reverse=True
        )

    def update_job_status(self, job_id: str, status: ScrapeStatus):
        job = self.get_job(job_id)
        if job:
            job.status = status

    def add_log(self, job_id: str, log: AgentLog):
        job = self.get_job(job_id)
        if job:
            job.logs.append(log)

    def set_plan(self, job_id: str, plan: ScrapingPlan):
        job = self.get_job(job_id)
        if job:
            job.plan = plan

    def set_places(self, job_id: str, places: List[Place]):
        job = self.get_job(job_id)
        if job:
            job.places = places
            job.totalPlaces = len(places)

    def add_reviews(self, job_id: str, reviews: List[Review]):
        job = self.get_job(job_id)
        if job:
            job.reviews.extend(reviews)
            job.totalReviews = len(job.reviews)

    def set_generated_script(self, job_id: str, script: str):
        job = self.get_job(job_id)
        if job:
            job.generatedScript = script

    def set_error(self, job_id: str, error: str):
        job = self.get_job(job_id)
        if job:
            job.error = error

    def complete_job(self, job_id: str):
        job = self.get_job(job_id)
        if job:
            job.status = ScrapeStatus.completed
            job.completedAt = datetime.isoformat(datetime.now())

storage = MemStorage()
