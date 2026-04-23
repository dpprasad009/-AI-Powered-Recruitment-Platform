import sqlite3

def migrate_db():
    try:
        conn = sqlite3.connect('bhr2.db')
        cursor = conn.cursor()
        
        print("Checking for missing columns...")
        
        # Check if 'location' exists
        cursor.execute("PRAGMA table_info(jobs)")
        columns = [col[1] for col in cursor.fetchall()]
        
        if 'location' not in columns:
            print("Adding 'location' column...")
            cursor.execute("ALTER TABLE jobs ADD COLUMN location TEXT DEFAULT 'Remote'")
            
        if 'salary' not in columns:
            print("Adding 'salary' column...")
            cursor.execute("ALTER TABLE jobs ADD COLUMN salary TEXT")
            
        conn.commit()
        print("Migration successful!")
    except Exception as e:
        print(f"Migration error: {e}")
    finally:
        conn.close()

if __name__ == "__main__":
    migrate_db()
