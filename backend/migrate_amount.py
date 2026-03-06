from database import engine
from sqlalchemy import text

def add_amount_column():
    with engine.connect() as conn:
        try:
            conn.execute(text("ALTER TABLE grants ADD COLUMN amount INTEGER DEFAULT 0;"))
            conn.commit()
            print("Successfully added 'amount' column to 'grants' table.")
        except Exception as e:
            print(f"Error (column might already exist check): {e}")

if __name__ == "__main__":
    add_amount_column()
