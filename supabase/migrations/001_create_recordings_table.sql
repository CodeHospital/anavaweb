-- Create recordings table to store recording data from mobile app
CREATE TABLE IF NOT EXISTS recordings (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL,
    model VARCHAR(255) NOT NULL,
    build VARCHAR(255) NOT NULL,
    version VARCHAR(255) NOT NULL,
    date DATE NOT NULL,
    slot_id INTEGER NOT NULL,
    start_timestamp BIGINT NOT NULL,
    end_timestamp BIGINT NOT NULL,
    amplitudes_json TEXT NOT NULL,
    longitude DECIMAL(10, 7),
    latitude DECIMAL(10, 7),
    duration INTEGER,
    percentage INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for better query performance
CREATE INDEX idx_recordings_user_id ON recordings(user_id);
CREATE INDEX idx_recordings_date ON recordings(date);
CREATE INDEX idx_recordings_user_id_date ON recordings(user_id, date);
CREATE INDEX idx_recordings_start_timestamp ON recordings(start_timestamp DESC);
CREATE INDEX idx_recordings_end_timestamp ON recordings(end_timestamp DESC);
CREATE INDEX idx_recordings_slot_id ON recordings(slot_id);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create trigger to automatically update updated_at
CREATE TRIGGER update_recordings_updated_at BEFORE UPDATE
    ON recordings FOR EACH ROW EXECUTE PROCEDURE 
    update_updated_at_column();

-- Add RLS (Row Level Security) policies if needed
ALTER TABLE recordings ENABLE ROW LEVEL SECURITY;

-- Create policy for authenticated users to read their own recordings
CREATE POLICY "Users can read their own recordings" ON recordings
    FOR SELECT USING (auth.uid()::text = user_id);

-- Create policy for authenticated users to insert their own recordings
CREATE POLICY "Users can insert their own recordings" ON recordings
    FOR INSERT WITH CHECK (auth.uid()::text = user_id);

-- Create policy for authenticated users to update their own recordings
CREATE POLICY "Users can update their own recordings" ON recordings
    FOR UPDATE USING (auth.uid()::text = user_id);

-- Create policy for authenticated users to delete their own recordings
CREATE POLICY "Users can delete their own recordings" ON recordings
    FOR DELETE USING (auth.uid()::text = user_id);

CREATE OR REPLACE FUNCTION get_user_count()
RETURNS TABLE(user_count bigint)
LANGUAGE sql
AS $$
  SELECT count(distinct user_id) AS user_count
  FROM recordings;
$$; 

create or replace function get_user_rank(start_date date, end_date date, target_user text)
returns table(user_id text, avg_percentage numeric, rank integer)
language sql
as $$
  with ranked_users as (
    select
      user_id,
      avg(percentage) as avg_percentage,
      rank() over (order by avg(percentage) desc) as rank
    from recordings
    where date between start_date and end_date
    group by user_id
  )
  select user_id, avg_percentage, rank
  from ranked_users
  where user_id = target_user
$$;
