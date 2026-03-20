from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, Field

class ScrapeStatus(str, Enum):
    pending = "pending"
    planning = "planning"
    searching = "searching"
    visiting_places = "visiting_places"
    extracting_reviews = "extracting_reviews"
    generating_script = "generating_script"
    executing = "executing"
    completed = "completed"
    failed = "failed"

class LogType(str, Enum):
    info = "info"
    success = "success"
    warning = "warning"
    error = "error"
    code = "code"
    plan = "plan"

class AgentLog(BaseModel):
    timestamp: str
    step: str
    message: str
    type: LogType

class DataType(str, Enum):
    reviews = "reviews"
    listings = "listings"
    photos = "photos"
    menus = "menus"
    contact_info = "contact_info"
    custom = "custom"

class ScrapingPlan(BaseModel):
    searchQuery: str
    dataType: DataType
    maxPlaces: int
    maxReviewsPerPlace: int
    fields: List[str]
    steps: List[str]

class Place(BaseModel):
    name: str
    rating: Optional[str] = None
    reviewCount: Optional[str] = None
    category: Optional[str] = None
    address: Optional[str] = None
    detailUrl: Optional[str] = None
    image: Optional[str] = None

class Review(BaseModel):
    placeName: str
    reviewerName: str
    rating: Optional[str] = None
    text: str
    date: Optional[str] = None
    likesCount: Optional[str] = None
    ownerReply: Optional[str] = None

class ScrapeJob(BaseModel):
    id: str
    prompt: str
    status: ScrapeStatus
    plan: Optional[ScrapingPlan] = None
    logs: List[AgentLog] = []
    places: List[Place] = []
    reviews: List[Review] = []
    generatedScript: Optional[str] = None
    totalPlaces: int = 0
    totalReviews: int = 0
    createdAt: str
    completedAt: Optional[str] = None
    error: Optional[str] = None

class CreateJobRequest(BaseModel):
    prompt: str
    maxPlaces: int = Field(default=5, ge=1, le=20)
    maxReviewsPerPlace: int = Field(default=10, ge=1, le=50)
