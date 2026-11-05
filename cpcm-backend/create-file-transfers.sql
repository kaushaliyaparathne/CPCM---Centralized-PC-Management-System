CREATE TABLE IF NOT EXISTS file_transfers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  pc_id INT NOT NULL,
  original_filename VARCHAR(255) NOT NULL,
  stored_filename VARCHAR(255) NOT NULL,
  file_size BIGINT UNSIGNED NOT NULL DEFAULT 0,
  status ENUM('pending','completed','failed') NOT NULL DEFAULT 'pending',
  error_message TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP NULL,
  INDEX idx_file_transfers_pc_id (pc_id),
  CONSTRAINT fk_file_transfers_pc
    FOREIGN KEY (pc_id) REFERENCES pcs(id) ON DELETE CASCADE
);
