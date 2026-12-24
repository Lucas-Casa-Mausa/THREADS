from sqlalchemy import Column, Integer, String, JSON, DateTime, func
from app.db.session import Base

class QuizQuestion(Base):
    __tablename__ = "quiz_questions"

    id = Column(String, primary_key=True)
    position = Column(Integer, nullable=False)  # order in the quiz
    section = Column(String, nullable=False)  # lesson that answers it: 'hero' | 'timeline' | 'race' | 'deadlock' | 'code'
    question = Column(String, nullable=False)
    options = Column(JSON, nullable=False)
    correct = Column(String, nullable=False)
    feedback = Column(JSON, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
