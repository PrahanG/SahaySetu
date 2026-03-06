from database import SessionLocal
import models
import random

def assign_random_amounts():
    db = SessionLocal()
    try:
        grants = db.query(models.Grant).filter(models.Grant.amount == 0).all()
        for grant in grants:
            # Assign a random amount between 10k and 500k, rounded to nearest 5k
            random_amount = random.randint(2, 100) * 5000
            grant.amount = random_amount
        db.commit()
        print(f"Assigned realistic amounts to {len(grants)} existing grants.")
    except Exception as e:
        print(f"Error: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    assign_random_amounts()
