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
) ENGINE=InnoDB AUTO_INCREMENT=93 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `activity_logs`
--

LOCK TABLES `activity_logs` WRITE;
/*!40000 ALTER TABLE `activity_logs` DISABLE KEYS */;
INSERT INTO `activity_logs` VALUES (3,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"Screenshot 2026-10-19 125816.png\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-03 03:29:48'),(4,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"Screenshot 2026-10-19 103018.png\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-03 03:58:53'),(5,1,'DESKTOP-VK35HOP','192.168.214.1','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-03 10:05:41'),(6,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"Screenshot 2026-10-22 134443.png\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-04 10:12:23'),(7,1,'DESKTOP-VK35HOP','192.168.214.1','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-04 10:15:43'),(8,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"Git-2.56.0.2-64-bit.exe\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-05 04:37:22'),(9,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"vlc-3.0.24-win64.exe\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-05 04:38:10'),(10,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"XAMPP Control Panel.zip\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-05 04:47:16'),(13,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"Screenshot 2026-10-22 134443.png\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-05 05:07:28'),(14,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"Screenshot 2026-10-22 133622.png\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-05 05:12:33'),(15,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"Screenshot 2026-10-26 115637.png\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-05 05:45:14'),(23,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','Received file \"Faculty NIGHT.pdf\" from DESKTOP-VK35HOP to the Main PC.','success',NULL,'admin','2026-11-05 06:43:19'),(24,1,'DESKTOP-VK35HOP','192.168.214.10','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-05 10:07:27'),(25,1,'DESKTOP-VK35HOP','192.168.214.10','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-05 10:13:01'),(26,1,'DESKTOP-VK35HOP','192.168.214.10','File Distribution','File \"Screenshot 2026-10-26 100612.png\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-06 02:58:55'),(27,1,'DESKTOP-VK35HOP','192.168.214.10','File Distribution','Received file \"PUAAViC Desktop Wallpaper (3).png\" from DESKTOP-VK35HOP to the Main PC.','success',NULL,'admin','2026-11-06 02:59:37'),(28,1,'DESKTOP-VK35HOP','192.168.214.10','File Distribution','Received file \"Doc1.pdf\" from DESKTOP-VK35HOP to the Main PC.','success',NULL,'admin','2026-11-06 03:05:50'),(29,1,'DESKTOP-VK35HOP','192.168.214.10','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-06 05:39:06'),(30,1,'DESKTOP-VK35HOP','192.168.214.10','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-06 06:02:29'),(38,7,'DESKTOP-V861JB3','192.168.214.17','shutdown','shutdown request sent successfully to DESKTOP-V861JB3.','success',NULL,'admin','2026-11-06 08:55:31'),(42,7,'DESKTOP-V861JB3','192.168.214.17','shutdown','shutdown request sent successfully to DESKTOP-V861JB3.','success',NULL,'admin','2026-11-06 10:15:15'),(43,1,'DESKTOP-VK35HOP','192.168.214.8','File Distribution','File \"Screenshot 2026-10-26 115637.png\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-09 07:14:14'),(44,1,'DESKTOP-VK35HOP','192.168.214.8','File Distribution','File \"Screenshot 2026-10-19 103018.png\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-09 07:15:08'),(45,1,'DESKTOP-VK35HOP','192.168.214.8','File Distribution','Received file \"images.jpg\" from DESKTOP-VK35HOP to the Main PC.','success',NULL,'admin','2026-11-09 07:19:39'),(46,1,'DESKTOP-VK35HOP','192.168.214.8','File Distribution','Received file \"images.png\" from DESKTOP-VK35HOP to the Main PC.','success',NULL,'admin','2026-11-09 07:19:39'),(47,1,'DESKTOP-VK35HOP','192.168.214.8','restart','restart request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-09 07:21:01'),(48,1,'DESKTOP-VK35HOP','192.168.214.8','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-09 10:17:58'),(49,1,'DESKTOP-VK35HOP','192.168.214.3','File Distribution','File \"mkt4201.pptx\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-10 05:41:51'),(51,1,'DESKTOP-VK35HOP','192.168.214.3','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-10 10:09:04'),(52,1,'DESKTOP-VK35HOP','192.168.214.1','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-11 09:50:03'),(54,1,'DESKTOP-VK35HOP','192.168.214.1','restart','restart request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-12 03:40:09'),(55,1,'DESKTOP-VK35HOP','192.168.214.1','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-12 03:45:16'),(56,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"eFood - 2025 - Tahir - Nutritional Composition  Phytochemical Profile  Extraction Methods of Bioactive Components  and (1).pdf\" distribution failed for DESKTOP-VK35HOP.','failed','timed out','admin','2026-11-12 04:18:21'),(57,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"eFood - 2025 - Tahir - Nutritional Composition  Phytochemical Profile  Extraction Methods of Bioactive Components  and (1).pdf\" distribution failed for DESKTOP-VK35HOP.','failed','timed out','admin','2026-11-12 04:19:20'),(58,2,'DESKTOP-V861JB3','192.168.214.17','File Distribution','File \"eFood - 2025 - Tahir - Nutritional Composition  Phytochemical Profile  Extraction Methods of Bioactive Components  and (1).pdf\" distribution failed for DESKTOP-V861JB3.','failed','Selected PC is offline.','admin','2026-11-12 04:20:05'),(59,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"eFood - 2025 - Tahir - Nutritional Composition  Phytochemical Profile  Extraction Methods of Bioactive Components  and (1).pdf\" distribution failed for DESKTOP-VK35HOP.','failed','timed out','admin','2026-11-12 04:20:43'),(60,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"eFood - 2025 - Tahir - Nutritional Composition  Phytochemical Profile  Extraction Methods of Bioactive Components  and (1).pdf\" distribution failed for DESKTOP-VK35HOP.','failed','timed out','admin','2026-11-12 04:33:38'),(61,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"proposal ppt.pptx\" distribution failed for DESKTOP-VK35HOP.','failed','timed out','admin','2026-11-12 04:34:58'),(62,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"proposal ppt.pptx\" distribution failed for DESKTOP-VK35HOP.','failed','timed out','admin','2026-11-12 04:57:30'),(63,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"Note11.pdf\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-12 06:06:32'),(64,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','Received file \"images.png\" from DESKTOP-VK35HOP to the Main PC.','success',NULL,'admin','2026-11-12 06:09:31'),(65,2,'DESKTOP-V861JB3','192.168.214.17','File Distribution','File \"Note12.pdf\" distribution failed for DESKTOP-V861JB3.','failed','Selected PC is offline.','admin','2026-11-12 06:46:09'),(75,NULL,'Table 11',NULL,'Table Created','Table 11 was created.','success',NULL,'admin','2026-11-12 08:36:02'),(76,NULL,'Table 11',NULL,'Table Deleted','Table 11 was deleted. 0 PC(s) moved to Computer Lab 01.','success',NULL,'admin','2026-11-12 08:37:57'),(77,NULL,'Table 10',NULL,'Table Deleted','Table 10 was deleted. 0 PC(s) moved to Computer Lab 01.','success',NULL,'admin','2026-11-12 08:38:00'),(78,2,'DESKTOP-V861JB3','192.168.214.17','PC Removed from Table','DESKTOP-V861JB3 removed from Table 01.','success',NULL,'admin','2026-11-12 08:38:15'),(79,2,'DESKTOP-V861JB3','192.168.214.17','PC Assigned to Table','DESKTOP-V861JB3 assigned to Table 01.','success',NULL,'admin','2026-11-12 08:38:21'),(82,2,'DESKTOP-V861JB3','192.168.214.17','PC Updated','DESKTOP-V861JB3 details updated: operating system.','success',NULL,'admin','2026-11-12 09:57:36'),(83,1,'DESKTOP-VK35HOP','192.168.214.1','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-12 10:10:08'),(84,NULL,'DESKTOP-V861JB3','192.168.214.17','PC Deleted','DESKTOP-V861JB3 was removed from PC Inventory.','success',NULL,'admin','2026-11-13 03:41:01'),(85,6,'DESKTOP-VK35HOP','192.168.214.1','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-13 04:08:30'),(86,8,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"Note13.pdf\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-13 04:34:29'),(87,8,'DESKTOP-VK35HOP','192.168.214.1','PC Updated','DESKTOP-VK35HOP details updated: location.','success',NULL,'admin','2026-11-13 04:40:47'),(88,8,'DESKTOP-VK35HOP','192.168.214.1','PC Assigned to Table','DESKTOP-VK35HOP assigned to Table 01.','success',NULL,'admin','2026-11-13 04:40:47'),(89,8,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','Received file \"dm.docx\" from DESKTOP-VK35HOP to the Main PC.','success',NULL,'admin','2026-11-13 04:41:44'),(90,8,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"CPCM-Remote-Test.txt\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-13 06:22:23'),(91,NULL,'Table 09',NULL,'Table Created','Table 09 was created.','success',NULL,'admin','2026-11-13 06:22:37');
/*!40000 ALTER TABLE `activity_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `admin_users`
--

DROP TABLE IF EXISTS `admin_users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `admin_users` (
  `id` int NOT NULL AUTO_INCREMENT,
  `username` varchar(100) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `role` varchar(30) NOT NULL DEFAULT 'admin',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `username` (`username`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `admin_users`
--

LOCK TABLES `admin_users` WRITE;
/*!40000 ALTER TABLE `admin_users` DISABLE KEYS */;
INSERT INTO `admin_users` VALUES (1,'admin','$2b$10$mIzZ.seZQ/ERo5yox5Ntoe7hVMCv.yNd5it4CNkkMrFKz4f.eAyFO','admin','2026-10-28 07:19:59');
/*!40000 ALTER TABLE `admin_users` ENABLE KEYS */;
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
  `install_command` varchar(500) DEFAULT NULL,
  `silent_args` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=14 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `approved_software`
--

LOCK TABLES `approved_software` WRITE;
/*!40000 ALTER TABLE `approved_software` DISABLE KEYS */;
INSERT INTO `approved_software` VALUES (7,'Google chrome','157.0.8103.39','Google Chrome web browser for Windows 64-bit computers.','1793763610328-googlechromestandaloneenterprise64__1_.msi',1,'2026-11-04 03:40:11','software-packages/1793763610328-googlechromestandaloneenterprise64__1_.msi',NULL,NULL),(8,'Mozilla Firefox ESR','140.5.0','Mozilla Firefox ESR 64-bit web browser for Windows.','1793768920963-Firefox_Setup_159.0.1.msi',1,'2026-11-04 05:08:41','software-packages/1793768920963-Firefox_Setup_159.0.1.msi',NULL,NULL),(9,'7-Zip','26.00','7-Zip file archiver for Windows 64-bit systems.','1793771953255-7z2605-x64.msi',1,'2026-11-04 05:59:13','software-packages/1793771953255-7z2605-x64.msi',NULL,NULL),(10,'VLC Media Player','3.0.24','Free multimedia player supporting many audio and video formats.','1793851849241-vlc-3.0.24-win64.exe',1,'2026-11-05 04:10:49','software-packages/1793851849241-vlc-3.0.24-win64.exe',NULL,'/S'),(11,'Visual Studio Code','1.142.0','Source code editor for software development.','1793851980702-VSCodeUserSetup-x64-1.142.0.exe',1,'2026-11-05 04:13:05','software-packages/1793851980702-VSCodeUserSetup-x64-1.142.0.exe',NULL,NULL),(12,'XAMPP','8.5.12','XAMPP is a free and open-source web server solution stack that includes Apache, MariaDB, PHP and phpMyAdmin. It is used for local web development and testing.','1794456003037-xampp-windows-x64-8.5.12-0-VS17-installer.exe',1,'2026-11-12 04:00:03','software-packages/1794456003037-xampp-windows-x64-8.5.12-0-VS17-installer.exe',NULL,NULL),(13,'MySQL Workbench','26.10.0','MySQL Workbench is a visual database design and administration tool used to manage MySQL databases, execute SQL queries, and design database schemas.','1794549704011-mysql-workbench-26.10.0-winx64.msi',1,'2026-11-13 06:01:45','software-packages/1794549704011-mysql-workbench-26.10.0-winx64.msi',NULL,'/qn /norestart');
/*!40000 ALTER TABLE `approved_software` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `file_transfers`
--

DROP TABLE IF EXISTS `file_transfers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `file_transfers` (
  `id` int NOT NULL AUTO_INCREMENT,
  `pc_id` int NOT NULL,
  `original_filename` varchar(255) NOT NULL,
  `stored_filename` varchar(255) NOT NULL,
  `file_size` bigint unsigned NOT NULL DEFAULT '0',
  `status` enum('pending','completed','failed') NOT NULL DEFAULT 'pending',
  `error_message` text,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `completed_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_file_transfers_pc_id` (`pc_id`),
  CONSTRAINT `fk_file_transfers_pc` FOREIGN KEY (`pc_id`) REFERENCES `pcs` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=46 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `file_transfers`
--

LOCK TABLES `file_transfers` WRITE;
/*!40000 ALTER TABLE `file_transfers` DISABLE KEYS */;
INSERT INTO `file_transfers` VALUES (44,8,'Note13.pdf','021b99a0-2a3f-45e6-86ab-2d3b6678f26d.pdf',690048,'completed',NULL,'2026-11-13 04:34:29','2026-11-13 04:34:30'),(45,8,'CPCM-Remote-Test.txt','e4a0a4ba-3c04-4b96-9432-3df15f3f68cf.txt',24,'completed',NULL,'2026-11-13 06:22:22','2026-11-13 06:22:23');
/*!40000 ALTER TABLE `file_transfers` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `pcs`
--

DROP TABLE IF EXISTS `pcs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `pcs` (
  `id` int NOT NULL AUTO_INCREMENT,
  `pc_number` int DEFAULT NULL,
  `pc_name` varchar(100) NOT NULL,
  `ip_address` varchar(45) NOT NULL,
  `location` varchar(150) DEFAULT NULL,
  `os` varchar(100) DEFAULT NULL,
  `status` enum('online','offline','unknown') DEFAULT 'unknown',
  `last_seen` datetime DEFAULT NULL,
  `meshcentral_node_id` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `meshcentral_node_id` (`meshcentral_node_id`)
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `pcs`
--

LOCK TABLES `pcs` WRITE;
/*!40000 ALTER TABLE `pcs` DISABLE KEYS */;
INSERT INTO `pcs` VALUES (8,NULL,'DESKTOP-VK35HOP','192.168.214.1','Table 01','Microsoft Windows 11 Home - 25H2/26200','online','2026-11-13 14:06:41','node//Akl2t8SmRlnQgwAicUX4DncW6x4xnghlFLvtUzLJoo$XUy1RYDgBJSKSUSX5yDze');
/*!40000 ALTER TABLE `pcs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `pcs_backup_before_id_reset`
--

DROP TABLE IF EXISTS `pcs_backup_before_id_reset`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `pcs_backup_before_id_reset` (
  `id` int NOT NULL DEFAULT '0',
  `pc_name` varchar(100) NOT NULL,
  `ip_address` varchar(45) NOT NULL,
  `location` varchar(150) DEFAULT NULL,
  `os` varchar(100) DEFAULT NULL,
  `status` enum('online','offline','unknown') DEFAULT 'unknown',
  `last_seen` datetime DEFAULT NULL,
  `meshcentral_node_id` varchar(255) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `pcs_backup_before_id_reset`
--

LOCK TABLES `pcs_backup_before_id_reset` WRITE;
/*!40000 ALTER TABLE `pcs_backup_before_id_reset` DISABLE KEYS */;
INSERT INTO `pcs_backup_before_id_reset` VALUES (6,'DESKTOP-VK35HOP','192.168.214.5','Computer Lab 02','Microsoft Windows 11 Home - 25H2/26200','online','2026-10-29 09:11:29','node//UQ5VXG@Asf8TK9dqi@EtnXPzuB2QGQivcvoZdnWq4rxL0GclBdruqMjG7dMKwk92');
/*!40000 ALTER TABLE `pcs_backup_before_id_reset` ENABLE KEYS */;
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
) ENGINE=InnoDB AUTO_INCREMENT=72 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `software_install_requests`
--

LOCK TABLES `software_install_requests` WRITE;
/*!40000 ALTER TABLE `software_install_requests` DISABLE KEYS */;
INSERT INTO `software_install_requests` VALUES (50,8,'2026-11-05 03:17:51','admin'),(52,9,'2026-11-05 03:42:00','admin'),(54,7,'2026-11-05 04:04:03','admin'),(57,10,'2026-11-05 05:15:24','admin'),(58,10,'2026-11-05 05:24:49','admin'),(59,10,'2026-11-06 02:58:21','admin'),(60,10,'2026-11-06 05:42:35','admin'),(61,11,'2026-11-06 05:44:42','admin'),(62,10,'2026-11-06 05:47:16','admin'),(69,11,'2026-11-06 09:20:16','admin'),(70,12,'2026-11-12 04:08:07','admin'),(71,13,'2026-11-13 06:04:05','admin');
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
) ENGINE=InnoDB AUTO_INCREMENT=72 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `software_install_targets`
--

LOCK TABLES `software_install_targets` WRITE;
/*!40000 ALTER TABLE `software_install_targets` DISABLE KEYS */;
INSERT INTO `software_install_targets` VALUES (50,50,1,'DESKTOP-VK35HOP','Success','Installer copied to C:\\CPCM-Installers\\1793768920963-Firefox_Setup_159.0.1.msi on DESKTOP-VK35HOP.','2026-11-05 08:47:51','2026-11-05 08:48:00'),(52,52,1,'DESKTOP-VK35HOP','Success','Installer copied to C:\\CPCM-Installers\\1793771953255-7z2605-x64.msi on DESKTOP-VK35HOP.','2026-11-05 09:12:00','2026-11-05 09:12:01'),(54,54,1,'DESKTOP-VK35HOP','Success','Installer copied to C:\\CPCM-Installers\\1793763610328-googlechromestandaloneenterprise64__1_.msi on DESKTOP-VK35HOP.','2026-11-05 09:34:03','2026-11-05 09:34:17'),(57,57,1,'DESKTOP-VK35HOP','Success','Installer copied to C:\\CPCM-Installers\\1793851849241-vlc-3.0.24-win64.exe on DESKTOP-VK35HOP.','2026-11-05 10:45:24','2026-11-05 10:45:28'),(58,58,1,'DESKTOP-VK35HOP','Success','Installer copied to C:\\CPCM\\CPCM-Installers\\1793851849241-vlc-3.0.24-win64.exe on DESKTOP-VK35HOP.','2026-11-05 10:54:49','2026-11-05 10:54:53'),(59,59,1,'DESKTOP-VK35HOP','Success','Installer copied to C:\\CPCM\\CPCM-Installers\\1793851849241-vlc-3.0.24-win64.exe on DESKTOP-VK35HOP.','2026-11-06 08:28:21','2026-11-06 08:28:25'),(60,60,1,'DESKTOP-VK35HOP','Failed','Remote installer preparation/upload failed: Unable to route','2026-11-06 11:12:35','2026-11-06 11:12:35'),(61,61,1,'DESKTOP-VK35HOP','Failed','Remote installer preparation/upload failed: Unable to route','2026-11-06 11:14:42','2026-11-06 11:14:42'),(62,62,1,'DESKTOP-VK35HOP','Success','Installer copied to C:\\CPCM\\CPCM-Installers\\1793851849241-vlc-3.0.24-win64.exe on DESKTOP-VK35HOP.','2026-11-06 11:17:16','2026-11-06 11:17:20'),(69,69,7,'DESKTOP-V861JB3','Success','Installer copied to C:\\CPCM\\CPCM-Installers\\1793851980702-VSCodeUserSetup-x64-1.142.0.exe on DESKTOP-V861JB3.','2026-11-06 14:50:16','2026-11-06 14:53:37'),(70,70,1,'DESKTOP-VK35HOP','Success','Installer copied to C:\\CPCM\\CPCM-Installers\\1794456003037-xampp-windows-x64-8.5.12-0-VS17-installer.exe on DESKTOP-VK35HOP.','2026-11-12 09:38:07','2026-11-12 09:41:24'),(71,71,8,'DESKTOP-VK35HOP','Success','Installer copied to C:\\CPCM\\CPCM-Installers\\1794549704011-mysql-workbench-26.10.0-winx64.msi on DESKTOP-VK35HOP.','2026-11-13 11:34:05','2026-11-13 11:37:29');
/*!40000 ALTER TABLE `software_install_targets` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping events for database 'cpcm_db'
--

--
-- Dumping routines for database 'cpcm_db'
--
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-11-13 15:23:22
