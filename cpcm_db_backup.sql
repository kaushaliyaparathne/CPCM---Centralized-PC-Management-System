-- MySQL dump 10.13  Distrib 26.7.0, for Win64 (x86_64)
--
-- Host: localhost    Database: cpcm_db
-- ------------------------------------------------------
-- Server version	26.7.0

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `activity_logs`
--

DROP TABLE IF EXISTS `activity_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `activity_logs` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `pc_id` int DEFAULT NULL,
  `pc_name` varchar(100) DEFAULT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `action_type` varchar(50) NOT NULL,
  `description` text,
  `status` enum('success','failed','error','pending') NOT NULL DEFAULT 'pending',
  `error_message` text,
  `performed_by` varchar(100) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_activity_created_at` (`created_at`),
  KEY `idx_activity_status` (`status`),
  KEY `idx_activity_action` (`action_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `activity_logs`
--

LOCK TABLES `activity_logs` WRITE;
/*!40000 ALTER TABLE `activity_logs` DISABLE KEYS */;
/*!40000 ALTER TABLE `activity_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `approved_software`
--

DROP TABLE IF EXISTS `approved_software`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `approved_software` (
  `id` int NOT NULL AUTO_INCREMENT,
  `software_name` varchar(150) NOT NULL,
  `version` varchar(50) DEFAULT '',
  `description` varchar(500) DEFAULT NULL,
  `installer_filename` varchar(255) NOT NULL,
  `approved` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `installer_path` varchar(500) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `approved_software`
--

LOCK TABLES `approved_software` WRITE;
/*!40000 ALTER TABLE `approved_software` DISABLE KEYS */;
INSERT INTO `approved_software` VALUES (1,'7-Zip','24.09','File compression utility','7zip-x64.exe',1,'2026-10-22 06:41:36',NULL),(2,'Google Chrome','Latest approved version','Web browser','chrome-installer.msi',1,'2026-10-22 06:41:36',NULL);
/*!40000 ALTER TABLE `approved_software` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `pcs`
--

DROP TABLE IF EXISTS `pcs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `pcs` (
  `id` int NOT NULL AUTO_INCREMENT,
  `pc_name` varchar(100) NOT NULL,
  `ip_address` varchar(45) NOT NULL,
  `location` varchar(150) DEFAULT NULL,
  `os` varchar(100) DEFAULT NULL,
  `status` enum('online','offline','unknown') DEFAULT 'unknown',
  `last_seen` datetime DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `pcs`
--

LOCK TABLES `pcs` WRITE;
/*!40000 ALTER TABLE `pcs` DISABLE KEYS */;
INSERT INTO `pcs` VALUES (2,'LAB-PC-02','192.168.214.2','Computer Lab 01','Windows 10','unknown',NULL),(3,'LAB-PC-01','192.168.214.2','Computer Lab 02','Windows 11','unknown',NULL),(4,'LAB-PC-03','192.168.214.2','Computer Lab 01','Windows 11','unknown',NULL),(5,'TEST-LAB-PC-04','192.168.214.4','Computer Lab 01','Windows 11','unknown',NULL);
/*!40000 ALTER TABLE `pcs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `software_install_requests`
--

DROP TABLE IF EXISTS `software_install_requests`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `software_install_requests` (
  `id` int NOT NULL AUTO_INCREMENT,
  `software_id` int NOT NULL,
  `requested_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `requested_by` varchar(100) DEFAULT 'admin',
  PRIMARY KEY (`id`),
  KEY `software_id` (`software_id`),
  CONSTRAINT `software_install_requests_ibfk_1` FOREIGN KEY (`software_id`) REFERENCES `approved_software` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `software_install_requests`
--

LOCK TABLES `software_install_requests` WRITE;
/*!40000 ALTER TABLE `software_install_requests` DISABLE KEYS */;
INSERT INTO `software_install_requests` VALUES (1,2,'2026-10-23 05:22:28','CPCM Admin');
/*!40000 ALTER TABLE `software_install_requests` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `software_install_targets`
--

DROP TABLE IF EXISTS `software_install_targets`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `software_install_targets` (
  `id` int NOT NULL AUTO_INCREMENT,
  `request_id` int NOT NULL,
  `pc_id` int NOT NULL,
  `pc_name` varchar(100) NOT NULL,
  `status` enum('Pending','In Progress','Success','Failed') NOT NULL DEFAULT 'Pending',
  `message` varchar(500) DEFAULT 'Waiting for an installation agent',
  `started_at` datetime DEFAULT NULL,
  `completed_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `request_id` (`request_id`),
  CONSTRAINT `software_install_targets_ibfk_1` FOREIGN KEY (`request_id`) REFERENCES `software_install_requests` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `software_install_targets`
--

LOCK TABLES `software_install_targets` WRITE;
/*!40000 ALTER TABLE `software_install_targets` DISABLE KEYS */;
INSERT INTO `software_install_targets` VALUES (1,1,4,'LAB-PC-03','Pending','Request saved; awaiting an authorized installation agent.',NULL,NULL);
/*!40000 ALTER TABLE `software_install_targets` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-10-23 15:29:09
