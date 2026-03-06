from sqlalchemy.orm import Session
from database import SessionLocal
from models import Grant
import datetime

def seed_grants():
    db = SessionLocal()
    try:
        for grant_data in grants_to_seed:
            # Check if exists
            existing = db.query(Grant).filter(Grant.title == grant_data["title"]).first()
            if not existing:
                print(f"Adding grant: {grant_data['title']}")
                grant = Grant(**grant_data)
                db.add(grant)
        db.commit()
        print("Done seeding grants.")
    except Exception as e:
        print(f"Error seeding grants: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    seed_grants()
