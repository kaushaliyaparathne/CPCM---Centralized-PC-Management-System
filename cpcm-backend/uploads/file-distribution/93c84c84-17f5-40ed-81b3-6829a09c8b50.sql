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
SET @MYSQLDUMP_TEMP_LOG_BIN = @@SESSION.SQL_LOG_BIN;
SET @@SESSION.SQL_LOG_BIN= 0;

--
-- GTID state at the beginning of the backup 
--

SET @@GLOBAL.GTID_PURGED=/*!80000 '+'*/ 'ca303727-cb93-11f1-8056-a860b60580c6:1-1218';

--
-- Current Database: `cpcm_db`
--

CREATE DATABASE /*!32312 IF NOT EXISTS*/ `cpcm_db` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci */ /*!80016 DEFAULT ENCRYPTION='N' */;

USE `cpcm_db`;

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
) ENGINE=InnoDB AUTO_INCREMENT=301 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `activity_logs`
--

LOCK TABLES `activity_logs` WRITE;
/*!40000 ALTER TABLE `activity_logs` DISABLE KEYS */;
INSERT INTO `activity_logs` VALUES (3,NULL,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"Screenshot 2026-10-19 125816.png\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-03 03:29:48'),(4,NULL,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"Screenshot 2026-10-19 103018.png\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-03 03:58:53'),(5,NULL,'DESKTOP-VK35HOP','192.168.214.1','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-03 10:05:41'),(6,NULL,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"Screenshot 2026-10-22 134443.png\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-04 10:12:23'),(7,NULL,'DESKTOP-VK35HOP','192.168.214.1','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-04 10:15:43'),(8,NULL,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"Git-2.56.0.2-64-bit.exe\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-05 04:37:22'),(9,NULL,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"vlc-3.0.24-win64.exe\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-05 04:38:10'),(10,NULL,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"XAMPP Control Panel.zip\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-05 04:47:16'),(13,NULL,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"Screenshot 2026-10-22 134443.png\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-05 05:07:28'),(14,NULL,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"Screenshot 2026-10-22 133622.png\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-05 05:12:33'),(15,NULL,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"Screenshot 2026-10-26 115637.png\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-05 05:45:14'),(23,NULL,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','Received file \"Faculty NIGHT.pdf\" from DESKTOP-VK35HOP to the Main PC.','success',NULL,'admin','2026-11-05 06:43:19'),(24,NULL,'DESKTOP-VK35HOP','192.168.214.10','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-05 10:07:27'),(25,NULL,'DESKTOP-VK35HOP','192.168.214.10','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-05 10:13:01'),(26,NULL,'DESKTOP-VK35HOP','192.168.214.10','File Distribution','File \"Screenshot 2026-10-26 100612.png\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-06 02:58:55'),(27,NULL,'DESKTOP-VK35HOP','192.168.214.10','File Distribution','Received file \"PUAAViC Desktop Wallpaper (3).png\" from DESKTOP-VK35HOP to the Main PC.','success',NULL,'admin','2026-11-06 02:59:37'),(28,NULL,'DESKTOP-VK35HOP','192.168.214.10','File Distribution','Received file \"Doc1.pdf\" from DESKTOP-VK35HOP to the Main PC.','success',NULL,'admin','2026-11-06 03:05:50'),(29,NULL,'DESKTOP-VK35HOP','192.168.214.10','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-06 05:39:06'),(30,NULL,'DESKTOP-VK35HOP','192.168.214.10','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-06 06:02:29'),(38,NULL,'DESKTOP-V861JB3','192.168.214.17','shutdown','shutdown request sent successfully to DESKTOP-V861JB3.','success',NULL,'admin','2026-11-06 08:55:31'),(42,NULL,'DESKTOP-V861JB3','192.168.214.17','shutdown','shutdown request sent successfully to DESKTOP-V861JB3.','success',NULL,'admin','2026-11-06 10:15:15'),(43,NULL,'DESKTOP-VK35HOP','192.168.214.8','File Distribution','File \"Screenshot 2026-10-26 115637.png\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-09 07:14:14'),(44,NULL,'DESKTOP-VK35HOP','192.168.214.8','File Distribution','File \"Screenshot 2026-10-19 103018.png\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-09 07:15:08'),(45,NULL,'DESKTOP-VK35HOP','192.168.214.8','File Distribution','Received file \"images.jpg\" from DESKTOP-VK35HOP to the Main PC.','success',NULL,'admin','2026-11-09 07:19:39'),(46,NULL,'DESKTOP-VK35HOP','192.168.214.8','File Distribution','Received file \"images.png\" from DESKTOP-VK35HOP to the Main PC.','success',NULL,'admin','2026-11-09 07:19:39'),(47,NULL,'DESKTOP-VK35HOP','192.168.214.8','restart','restart request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-09 07:21:01'),(48,NULL,'DESKTOP-VK35HOP','192.168.214.8','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-09 10:17:58'),(49,NULL,'DESKTOP-VK35HOP','192.168.214.3','File Distribution','File \"mkt4201.pptx\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-10 05:41:51'),(51,NULL,'DESKTOP-VK35HOP','192.168.214.3','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-10 10:09:04'),(52,NULL,'DESKTOP-VK35HOP','192.168.214.1','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-11 09:50:03'),(54,NULL,'DESKTOP-VK35HOP','192.168.214.1','restart','restart request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-12 03:40:09'),(55,NULL,'DESKTOP-VK35HOP','192.168.214.1','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-12 03:45:16'),(56,NULL,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"eFood - 2025 - Tahir - Nutritional Composition  Phytochemical Profile  Extraction Methods of Bioactive Components  and (1).pdf\" distribution failed for DESKTOP-VK35HOP.','failed','timed out','admin','2026-11-12 04:18:21'),(57,NULL,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"eFood - 2025 - Tahir - Nutritional Composition  Phytochemical Profile  Extraction Methods of Bioactive Components  and (1).pdf\" distribution failed for DESKTOP-VK35HOP.','failed','timed out','admin','2026-11-12 04:19:20'),(58,1,'DESKTOP-V861JB3','192.168.214.17','File Distribution','File \"eFood - 2025 - Tahir - Nutritional Composition  Phytochemical Profile  Extraction Methods of Bioactive Components  and (1).pdf\" distribution failed for DESKTOP-V861JB3.','failed','Selected PC is offline.','admin','2026-11-12 04:20:05'),(59,NULL,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"eFood - 2025 - Tahir - Nutritional Composition  Phytochemical Profile  Extraction Methods of Bioactive Components  and (1).pdf\" distribution failed for DESKTOP-VK35HOP.','failed','timed out','admin','2026-11-12 04:20:43'),(60,NULL,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"eFood - 2025 - Tahir - Nutritional Composition  Phytochemical Profile  Extraction Methods of Bioactive Components  and (1).pdf\" distribution failed for DESKTOP-VK35HOP.','failed','timed out','admin','2026-11-12 04:33:38'),(61,NULL,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"proposal ppt.pptx\" distribution failed for DESKTOP-VK35HOP.','failed','timed out','admin','2026-11-12 04:34:58'),(62,NULL,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"proposal ppt.pptx\" distribution failed for DESKTOP-VK35HOP.','failed','timed out','admin','2026-11-12 04:57:30'),(63,NULL,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"Note11.pdf\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-12 06:06:32'),(64,NULL,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','Received file \"images.png\" from DESKTOP-VK35HOP to the Main PC.','success',NULL,'admin','2026-11-12 06:09:31'),(65,1,'DESKTOP-V861JB3','192.168.214.17','File Distribution','File \"Note12.pdf\" distribution failed for DESKTOP-V861JB3.','failed','Selected PC is offline.','admin','2026-11-12 06:46:09'),(75,NULL,'Table 11',NULL,'Table Created','Table 11 was created.','success',NULL,'admin','2026-11-12 08:36:02'),(76,NULL,'Table 11',NULL,'Table Deleted','Table 11 was deleted. 0 PC(s) moved to Computer Lab 01.','success',NULL,'admin','2026-11-12 08:37:57'),(77,NULL,'Table 10',NULL,'Table Deleted','Table 10 was deleted. 0 PC(s) moved to Computer Lab 01.','success',NULL,'admin','2026-11-12 08:38:00'),(78,1,'DESKTOP-V861JB3','192.168.214.17','PC Removed from Table','DESKTOP-V861JB3 removed from Table 01.','success',NULL,'admin','2026-11-12 08:38:15'),(79,1,'DESKTOP-V861JB3','192.168.214.17','PC Assigned to Table','DESKTOP-V861JB3 assigned to Table 01.','success',NULL,'admin','2026-11-12 08:38:21'),(82,1,'DESKTOP-V861JB3','192.168.214.17','PC Updated','DESKTOP-V861JB3 details updated: operating system.','success',NULL,'admin','2026-11-12 09:57:36'),(83,NULL,'DESKTOP-VK35HOP','192.168.214.1','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-12 10:10:08'),(84,NULL,'DESKTOP-V861JB3','192.168.214.17','PC Deleted','DESKTOP-V861JB3 was removed from PC Inventory.','success',NULL,'admin','2026-11-13 03:41:01'),(85,NULL,'DESKTOP-VK35HOP','192.168.214.1','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-13 04:08:30'),(86,NULL,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"Note13.pdf\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-13 04:34:29'),(87,NULL,'DESKTOP-VK35HOP','192.168.214.1','PC Updated','DESKTOP-VK35HOP details updated: location.','success',NULL,'admin','2026-11-13 04:40:47'),(88,NULL,'DESKTOP-VK35HOP','192.168.214.1','PC Assigned to Table','DESKTOP-VK35HOP assigned to Table 01.','success',NULL,'admin','2026-11-13 04:40:47'),(89,NULL,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','Received file \"dm.docx\" from DESKTOP-VK35HOP to the Main PC.','success',NULL,'admin','2026-11-13 04:41:44'),(90,NULL,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"CPCM-Remote-Test.txt\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-13 06:22:23'),(91,NULL,'Table 09',NULL,'Table Created','Table 09 was created.','success',NULL,'admin','2026-11-13 06:22:37'),(93,NULL,'DESKTOP-VK35HOP','192.168.214.1','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-13 09:59:10'),(94,1,'DESKTOP-U3FPCOA','192.168.214.10','PC Updated','DESKTOP-U3FPCOA details updated: location.','success',NULL,'admin','2026-11-16 03:59:53'),(95,1,'DESKTOP-U3FPCOA','192.168.214.10','PC Assigned to Table','DESKTOP-U3FPCOA assigned to Table 02.','success',NULL,'admin','2026-11-16 03:59:53'),(96,NULL,'DESKTOP-VK35HOP','192.168.214.3','File Distribution','File \"CPCM_Simple_Explanation.pdf\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-16 04:03:51'),(97,1,'DESKTOP-U3FPCOA','192.168.214.10','File Distribution','File \"CPCM_Simple_Explanation.pdf\" successfully distributed to DESKTOP-U3FPCOA.','success',NULL,'admin','2026-11-16 04:03:52'),(98,2,'ws','192.168.214.3','PC Updated','ws details updated: location.','success',NULL,'admin','2026-11-16 04:40:51'),(99,2,'ws','192.168.214.3','PC Assigned to Table','ws assigned to Table 02.','success',NULL,'admin','2026-11-16 04:40:51'),(100,NULL,'DESKTOP-VK35HOP','192.168.214.3','File Distribution','Received file \"PUAAViC Desktop Wallpaper (3).png\" from DESKTOP-VK35HOP to Main PC folder \"DESKTOP-VK35HOP\".','success',NULL,'admin','2026-11-16 04:55:27'),(101,1,'DESKTOP-U3FPCOA','192.168.214.10','File Distribution','Received file \"LOGO.png\" from DESKTOP-U3FPCOA to Main PC folder \"DESKTOP-U3FPCOA\".','success',NULL,'admin','2026-11-16 04:55:43'),(102,1,'DESKTOP-U3FPCOA','192.168.214.10','shutdown','shutdown request sent successfully to DESKTOP-U3FPCOA.','success',NULL,'admin','2026-11-16 05:09:17'),(103,NULL,'DESKTOP-VK35HOP','192.168.214.3','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-16 05:13:26'),(104,NULL,'DESKTOP-VK35HOP','192.168.214.3','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-16 05:29:09'),(105,1,'DESKTOP-U3FPCOA','192.168.214.10','shutdown','shutdown request sent successfully to DESKTOP-U3FPCOA.','success',NULL,'admin','2026-11-16 05:29:09'),(106,1,'DESKTOP-U3FPCOA','192.168.214.10','PC Updated','DESKTOP-U3FPCOA details updated: location.','success',NULL,'admin','2026-11-16 05:33:22'),(107,1,'DESKTOP-U3FPCOA','192.168.214.10','PC Removed from Table','DESKTOP-U3FPCOA removed from Table 02.','success',NULL,'admin','2026-11-16 05:33:23'),(108,2,'ws','192.168.214.3','PC Updated','ws details updated: location.','success',NULL,'admin','2026-11-16 05:33:24'),(109,2,'ws','192.168.214.3','PC Removed from Table','ws removed from Table 02.','success',NULL,'admin','2026-11-16 05:33:24'),(110,NULL,'DESKTOP-VK35HOP','192.168.214.3','PC Updated','DESKTOP-VK35HOP details updated: location.','success',NULL,'admin','2026-11-16 05:33:27'),(111,NULL,'DESKTOP-VK35HOP','192.168.214.3','PC Removed from Table','DESKTOP-VK35HOP removed from Table 01.','success',NULL,'admin','2026-11-16 05:33:27'),(112,NULL,'DESKTOP-VK35HOP','192.168.214.3','PC Updated','DESKTOP-VK35HOP details updated: location.','success',NULL,'admin','2026-11-16 05:33:42'),(113,NULL,'DESKTOP-VK35HOP','192.168.214.3','PC Assigned to Table','DESKTOP-VK35HOP assigned to Table 02.','success',NULL,'admin','2026-11-16 05:33:42'),(114,NULL,'DESKTOP-VK35HOP','192.168.214.3','PC Updated','DESKTOP-VK35HOP details updated: location.','success',NULL,'admin','2026-11-16 05:33:45'),(115,NULL,'DESKTOP-VK35HOP','192.168.214.3','PC Removed from Table','DESKTOP-VK35HOP moved from Table 02 to Table 01.','success',NULL,'admin','2026-11-16 05:33:45'),(116,NULL,'DESKTOP-VK35HOP','192.168.214.3','PC Assigned to Table','DESKTOP-VK35HOP assigned to Table 01.','success',NULL,'admin','2026-11-16 05:33:45'),(117,1,'DESKTOP-U3FPCOA','192.168.214.10','PC Updated','DESKTOP-U3FPCOA details updated: location.','success',NULL,'admin','2026-11-16 05:33:48'),(118,1,'DESKTOP-U3FPCOA','192.168.214.10','PC Assigned to Table','DESKTOP-U3FPCOA assigned to Table 02.','success',NULL,'admin','2026-11-16 05:33:48'),(119,2,'ws','192.168.214.3','PC Updated','ws details updated: location.','success',NULL,'admin','2026-11-16 05:33:51'),(120,2,'ws','192.168.214.3','PC Assigned to Table','ws assigned to Table 02.','success',NULL,'admin','2026-11-16 05:33:51'),(121,NULL,'DESKTOP-VK35HOP','192.168.214.3','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-16 08:08:06'),(122,NULL,'DESKTOP-VK35HOP','192.168.214.3','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-16 10:09:58'),(123,NULL,'DESKTOP-VK35HOP','192.168.214.1','PC Updated','DESKTOP-VK35HOP details updated: location.','success',NULL,'admin','2026-11-17 09:40:49'),(124,NULL,'DESKTOP-VK35HOP','192.168.214.1','PC Assigned to Table','DESKTOP-VK35HOP assigned to Table 01.','success',NULL,'admin','2026-11-17 09:40:49'),(125,NULL,'DESKTOP-VK35HOP','192.168.214.1','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-17 10:08:42'),(126,NULL,'DESKTOP-VK35HOP','192.168.214.18','PC Updated','DESKTOP-VK35HOP details updated: location.','success',NULL,'admin','2026-11-19 09:25:41'),(127,NULL,'DESKTOP-VK35HOP','192.168.214.18','PC Assigned to Table','DESKTOP-VK35HOP assigned to Table 02.','success',NULL,'admin','2026-11-19 09:25:41'),(128,NULL,'DESKTOP-VK35HOP','192.168.214.18','PC Updated','DESKTOP-VK35HOP details updated: location.','success',NULL,'admin','2026-11-19 09:25:43'),(129,NULL,'DESKTOP-VK35HOP','192.168.214.18','PC Removed from Table','DESKTOP-VK35HOP moved from Table 02 to Table 01.','success',NULL,'admin','2026-11-19 09:25:43'),(130,NULL,'DESKTOP-VK35HOP','192.168.214.18','PC Assigned to Table','DESKTOP-VK35HOP assigned to Table 01.','success',NULL,'admin','2026-11-19 09:25:43'),(131,4,'WS1002','192.168.214.19','PC Updated','WS1002 details updated: location.','success',NULL,'admin','2026-11-20 03:00:50'),(132,4,'WS1002','192.168.214.19','PC Assigned to Table','WS1002 assigned to Table 03.','success',NULL,'admin','2026-11-20 03:00:50'),(133,3,'WS1001','192.168.214.20','PC Updated','WS1001 details updated: location.','success',NULL,'admin','2026-11-20 03:00:56'),(134,3,'WS1001','192.168.214.20','PC Assigned to Table','WS1001 assigned to Table 02.','success',NULL,'admin','2026-11-20 03:00:56'),(135,5,'WS1004','192.168.214.13','PC Updated','WS1004 details updated: location.','success',NULL,'admin','2026-11-20 03:01:00'),(136,5,'WS1004','192.168.214.13','PC Assigned to Table','WS1004 assigned to Table 02.','success',NULL,'admin','2026-11-20 03:01:00'),(137,2,'ws','192.168.214.3','PC Updated','ws details updated: location.','success',NULL,'admin','2026-11-20 03:02:56'),(138,2,'ws','192.168.214.3','PC Removed from Table','ws removed from Table 02.','success',NULL,'admin','2026-11-20 03:02:56'),(139,1,'DESKTOP-U3FPCOA','fe80::3197:ad61:5b3:bc85%2','PC Updated','DESKTOP-U3FPCOA details updated: location.','success',NULL,'admin','2026-11-20 03:02:58'),(140,1,'DESKTOP-U3FPCOA','fe80::3197:ad61:5b3:bc85%2','PC Removed from Table','DESKTOP-U3FPCOA removed from Table 02.','success',NULL,'admin','2026-11-20 03:02:58'),(141,3,'WS1001','192.168.214.20','PC Updated','WS1001 details updated: location.','success',NULL,'admin','2026-11-20 03:03:00'),(142,3,'WS1001','192.168.214.20','PC Removed from Table','WS1001 removed from Table 02.','success',NULL,'admin','2026-11-20 03:03:00'),(143,5,'WS1004','192.168.214.13','PC Updated','WS1004 details updated: location.','success',NULL,'admin','2026-11-20 03:03:02'),(144,5,'WS1004','192.168.214.13','PC Removed from Table','WS1004 removed from Table 02.','success',NULL,'admin','2026-11-20 03:03:02'),(145,3,'WS1001','192.168.214.20','PC Updated','WS1001 details updated: location.','success',NULL,'admin','2026-11-20 03:03:05'),(146,3,'WS1001','192.168.214.20','PC Assigned to Table','WS1001 assigned to Table 01.','success',NULL,'admin','2026-11-20 03:03:05'),(147,3,'WS1001','192.168.214.20','PC Updated','WS1001 details updated: location.','success',NULL,'admin','2026-11-20 03:03:07'),(148,3,'WS1001','192.168.214.20','PC Removed from Table','WS1001 moved from Table 01 to Table 02.','success',NULL,'admin','2026-11-20 03:03:07'),(149,3,'WS1001','192.168.214.20','PC Assigned to Table','WS1001 assigned to Table 02.','success',NULL,'admin','2026-11-20 03:03:07'),(150,1,'DESKTOP-U3FPCOA','fe80::3197:ad61:5b3:bc85%2','PC Updated','DESKTOP-U3FPCOA details updated: IP address, location.','success',NULL,'admin','2026-11-20 03:04:39'),(151,1,'DESKTOP-U3FPCOA','fe80::3197:ad61:5b3:bc85%2','PC Assigned to Table','DESKTOP-U3FPCOA assigned to Table 02.','success',NULL,'admin','2026-11-20 03:04:39'),(152,5,'WS1004','192.168.214.13','PC Updated','WS1004 details updated: location.','success',NULL,'admin','2026-11-20 03:06:30'),(153,5,'WS1004','192.168.214.13','PC Assigned to Table','WS1004 assigned to Table 02.','success',NULL,'admin','2026-11-20 03:06:30'),(154,2,'ws','192.168.214.3','PC Updated','ws details updated: location.','success',NULL,'admin','2026-11-20 03:06:32'),(155,2,'ws','192.168.214.3','PC Assigned to Table','ws assigned to Table 02.','success',NULL,'admin','2026-11-20 03:06:33'),(156,1,'DESKTOP-U3FPCOA','192.168.214.10','File Distribution','File \"CPCM_Simple_Explanation.pdf\" successfully distributed to DESKTOP-U3FPCOA.','success',NULL,'admin','2026-11-20 03:16:41'),(157,2,'ws','192.168.214.3','File Distribution','File \"CPCM_Simple_Explanation.pdf\" successfully distributed to ws.','success',NULL,'admin','2026-11-20 03:16:41'),(158,NULL,'DESKTOP-VK35HOP','192.168.214.18','File Distribution','File \"CPCM_Simple_Explanation.pdf\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-20 03:16:41'),(159,4,'WS1002','192.168.214.19','File Distribution','File \"Screenshot 2026-10-19 133735.png\" successfully distributed to WS1002.','success',NULL,'admin','2026-11-20 03:45:09'),(160,5,'WS1004','192.168.214.13','File Distribution','File \"Screenshot 2026-10-19 133318.png\" successfully distributed to WS1004.','success',NULL,'admin','2026-11-20 03:52:50'),(161,3,'WS1001','192.168.214.20','shutdown','shutdown request sent successfully to WS1001.','success',NULL,'admin','2026-11-20 04:46:50'),(162,1,'DESKTOP-U3FPCOA','192.168.214.10','shutdown','shutdown request sent successfully to DESKTOP-U3FPCOA.','success',NULL,'admin','2026-11-20 04:47:38'),(163,2,'ws','192.168.214.3','shutdown','shutdown request sent successfully to ws.','success',NULL,'admin','2026-11-20 04:47:38'),(164,NULL,'DESKTOP-VK35HOP','192.168.214.18','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-20 04:47:38'),(165,3,'WS1001','192.168.214.20','shutdown','shutdown request sent successfully to WS1001.','success',NULL,'admin','2026-11-20 04:47:38'),(166,4,'WS1002','192.168.214.19','shutdown','shutdown request sent successfully to WS1002.','success',NULL,'admin','2026-11-20 04:47:38'),(167,5,'WS1004','192.168.214.13','shutdown','shutdown request sent successfully to WS1004.','success',NULL,'admin','2026-11-20 04:47:38'),(168,NULL,'DESKTOP-VK35HOP','fe80::a7eb:b6b2:5ef9:1940%2','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-20 05:43:01'),(169,2,'ws','192.168.214.3','shutdown','shutdown request sent successfully to ws.','success',NULL,'admin','2026-11-20 06:12:10'),(170,NULL,'DESKTOP-VK35HOP','fe80::a7eb:b6b2:5ef9:1940%2','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-20 06:12:10'),(171,5,'WS1004','192.168.214.13','shutdown','shutdown request sent successfully to WS1004.','success',NULL,'admin','2026-11-20 06:12:10'),(172,4,'WS1002','fe80::9bd9:9658:eb92:8aae%2','shutdown','shutdown request sent successfully to WS1002.','success',NULL,'admin','2026-11-20 06:16:03'),(173,1,'DESKTOP-U3FPCOA','192.168.214.10','shutdown','shutdown request sent successfully to DESKTOP-U3FPCOA.','success',NULL,'admin','2026-11-20 06:18:01'),(174,4,'WS1002','fe80::9bd9:9658:eb92:8aae%2','shutdown','shutdown request sent successfully to WS1002.','success',NULL,'admin','2026-11-20 06:18:01'),(175,3,'WS1001','fe80::db88:340d:f1df:c3ca%2','shutdown','shutdown request sent successfully to WS1001.','success',NULL,'admin','2026-11-20 06:38:08'),(182,2,'ws','192.168.214.3','shutdown','shutdown request sent successfully to ws.','success',NULL,'admin','2026-11-23 02:37:41'),(183,NULL,'DESKTOP-VK35HOP','fe80::a7eb:b6b2:5ef9:1940%2','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-23 05:25:37'),(184,1,'DESKTOP-U3FPCOA','192.168.214.10','PC Updated','DESKTOP-U3FPCOA details updated: location.','success',NULL,'admin','2026-11-23 07:27:13'),(185,1,'DESKTOP-U3FPCOA','192.168.214.10','PC Removed from Table','DESKTOP-U3FPCOA moved from Table 02 to Table 01.','success',NULL,'admin','2026-11-23 07:27:13'),(186,1,'DESKTOP-U3FPCOA','192.168.214.10','PC Assigned to Table','DESKTOP-U3FPCOA assigned to Table 01.','success',NULL,'admin','2026-11-23 07:27:14'),(187,2,'ws','192.168.214.3','PC Updated','ws details updated: location.','success',NULL,'admin','2026-11-23 07:27:15'),(188,2,'ws','192.168.214.3','PC Removed from Table','ws moved from Table 02 to Table 01.','success',NULL,'admin','2026-11-23 07:27:15'),(189,2,'ws','192.168.214.3','PC Assigned to Table','ws assigned to Table 01.','success',NULL,'admin','2026-11-23 07:27:15'),(190,3,'WS1001','fe80::db88:340d:f1df:c3ca%2','PC Updated','WS1001 details updated: location.','success',NULL,'admin','2026-11-23 07:27:17'),(191,3,'WS1001','fe80::db88:340d:f1df:c3ca%2','PC Removed from Table','WS1001 moved from Table 02 to Table 01.','success',NULL,'admin','2026-11-23 07:27:17'),(192,3,'WS1001','fe80::db88:340d:f1df:c3ca%2','PC Assigned to Table','WS1001 assigned to Table 01.','success',NULL,'admin','2026-11-23 07:27:17'),(193,5,'WS1004','192.168.214.13','PC Updated','WS1004 details updated: location.','success',NULL,'admin','2026-11-23 07:27:19'),(194,5,'WS1004','192.168.214.13','PC Removed from Table','WS1004 moved from Table 02 to Table 01.','success',NULL,'admin','2026-11-23 07:27:19'),(195,5,'WS1004','192.168.214.13','PC Assigned to Table','WS1004 assigned to Table 01.','success',NULL,'admin','2026-11-23 07:27:19'),(196,NULL,'DESKTOP-VK35HOP','192.168.214.4','PC Updated','DESKTOP-VK35HOP details updated: location.','success',NULL,'admin','2026-11-23 07:27:23'),(197,NULL,'DESKTOP-VK35HOP','192.168.214.4','PC Removed from Table','DESKTOP-VK35HOP moved from Table 01 to Table 03.','success',NULL,'admin','2026-11-23 07:27:23'),(198,NULL,'DESKTOP-VK35HOP','192.168.214.4','PC Assigned to Table','DESKTOP-VK35HOP assigned to Table 03.','success',NULL,'admin','2026-11-23 07:27:23'),(199,4,'WS1002','fe80::9bd9:9658:eb92:8aae%2','PC Updated','WS1002 details updated: location.','success',NULL,'admin','2026-11-23 07:27:28'),(200,4,'WS1002','fe80::9bd9:9658:eb92:8aae%2','PC Removed from Table','WS1002 moved from Table 03 to Table 04.','success',NULL,'admin','2026-11-23 07:27:29'),(201,4,'WS1002','fe80::9bd9:9658:eb92:8aae%2','PC Assigned to Table','WS1002 assigned to Table 04.','success',NULL,'admin','2026-11-23 07:27:29'),(233,NULL,'DESKTOP-VK35HOP','192.168.214.4','shutdown','shutdown request failed for DESKTOP-VK35HOP.','failed','PC is offline in MeshCentral.','admin','2026-11-23 08:32:48'),(234,NULL,'DESKTOP-VK35HOP','192.168.214.4','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-23 08:35:33'),(235,NULL,'DESKTOP-VK35HOP','192.168.214.3','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-23 10:09:47'),(236,NULL,'DESKTOP-VK35HOP','192.168.214.3','PC Deleted','DESKTOP-VK35HOP was deleted. Previous Display ID: 3.','success',NULL,'admin','2026-11-26 04:56:10'),(237,4,'WS1002','192.168.214.19','PC Updated','WS1002 details updated: location.','success',NULL,'admin','2026-11-26 05:30:08'),(238,4,'WS1002','192.168.214.19','PC Removed from Table','WS1002 moved from Table 04 to Table 08.','success',NULL,'admin','2026-11-26 05:30:08'),(239,4,'WS1002','192.168.214.19','PC Assigned to Table','WS1002 assigned to Table 08.','success',NULL,'admin','2026-11-26 05:30:08'),(240,4,'WS1002','192.168.214.19','PC Updated','WS1002 details updated: location.','success',NULL,'admin','2026-11-26 05:56:57'),(241,4,'WS1002','192.168.214.19','PC Removed from Table','WS1002 moved from Table 08 to Table 04.','success',NULL,'admin','2026-11-26 05:56:57'),(242,4,'WS1002','192.168.214.19','PC Assigned to Table','WS1002 assigned to Table 04, slot 1.','success',NULL,'admin','2026-11-26 05:56:58'),(287,6,'DESKTOP-VK35HOP','192.168.214.2','PC Updated','DESKTOP-VK35HOP details updated: location.','success',NULL,'admin','2026-11-27 06:08:56'),(288,6,'DESKTOP-VK35HOP','192.168.214.2','PC Assigned to Table','DESKTOP-VK35HOP assigned to Table 03, slot 1.','success',NULL,'admin','2026-11-27 06:08:56'),(289,7,'DESKTOP-2L0VE83','192.168.214.4','PC Updated','DESKTOP-2L0VE83 details updated: location.','success',NULL,'admin','2026-11-27 06:13:21'),(290,7,'DESKTOP-2L0VE83','192.168.214.4','PC Assigned to Table','DESKTOP-2L0VE83 assigned to Table 06, slot 1.','success',NULL,'admin','2026-11-27 06:13:21'),(291,8,'DESKTOP-T7C9VJU','192.168.214.5','PC Updated','DESKTOP-T7C9VJU details updated: location.','success',NULL,'admin','2026-11-27 06:13:50'),(292,8,'DESKTOP-T7C9VJU','192.168.214.5','PC Assigned to Table','DESKTOP-T7C9VJU assigned to Table 06, slot 2.','success',NULL,'admin','2026-11-27 06:13:51'),(293,6,'DESKTOP-VK35HOP','192.168.214.2','File Distribution','File \"Note11.pdf\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-27 07:29:25'),(294,7,'DESKTOP-2L0VE83','192.168.214.4','File Distribution','File \"Note11.pdf\" successfully distributed to DESKTOP-2L0VE83.','success',NULL,'admin','2026-11-27 07:29:25'),(295,8,'DESKTOP-T7C9VJU','192.168.214.5','File Distribution','File \"Note11.pdf\" successfully distributed to DESKTOP-T7C9VJU.','success',NULL,'admin','2026-11-27 07:29:25'),(296,8,'DESKTOP-T7C9VJU','192.168.214.5','File Distribution','Received file \"Note11.pdf\" from DESKTOP-T7C9VJU to Main PC folder \"DESKTOP-T7C9VJU\".','success',NULL,'admin','2026-11-27 07:40:07'),(297,7,'DESKTOP-2L0VE83','192.168.214.4','File Distribution','Received file \"Note11.pdf\" from DESKTOP-2L0VE83 to Main PC folder \"DESKTOP-2L0VE83\".','success',NULL,'admin','2026-11-27 07:40:12'),(298,6,'DESKTOP-VK35HOP','192.168.214.2','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-27 08:10:28'),(299,7,'DESKTOP-2L0VE83','192.168.214.4','shutdown','shutdown request sent successfully to DESKTOP-2L0VE83.','success',NULL,'admin','2026-11-27 08:10:28'),(300,8,'DESKTOP-T7C9VJU','192.168.214.5','shutdown','shutdown request sent successfully to DESKTOP-T7C9VJU.','success',NULL,'admin','2026-11-27 08:10:28');
/*!40000 ALTER TABLE `activity_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `activity_logs_pre_renumber`
--

DROP TABLE IF EXISTS `activity_logs_pre_renumber`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `activity_logs_pre_renumber` (
  `id` bigint unsigned NOT NULL DEFAULT '0',
  `pc_id` int DEFAULT NULL,
  `pc_name` varchar(100) DEFAULT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `action_type` varchar(50) NOT NULL,
  `description` text,
  `status` enum('success','failed','error','pending') NOT NULL DEFAULT 'pending',
  `error_message` text,
  `performed_by` varchar(100) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `activity_logs_pre_renumber`
--

LOCK TABLES `activity_logs_pre_renumber` WRITE;
/*!40000 ALTER TABLE `activity_logs_pre_renumber` DISABLE KEYS */;
INSERT INTO `activity_logs_pre_renumber` VALUES (3,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"Screenshot 2026-10-19 125816.png\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-03 03:29:48'),(4,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"Screenshot 2026-10-19 103018.png\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-03 03:58:53'),(5,1,'DESKTOP-VK35HOP','192.168.214.1','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-03 10:05:41'),(6,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"Screenshot 2026-10-22 134443.png\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-04 10:12:23'),(7,1,'DESKTOP-VK35HOP','192.168.214.1','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-04 10:15:43'),(8,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"Git-2.56.0.2-64-bit.exe\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-05 04:37:22'),(9,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"vlc-3.0.24-win64.exe\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-05 04:38:10'),(10,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"XAMPP Control Panel.zip\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-05 04:47:16'),(13,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"Screenshot 2026-10-22 134443.png\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-05 05:07:28'),(14,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"Screenshot 2026-10-22 133622.png\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-05 05:12:33'),(15,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"Screenshot 2026-10-26 115637.png\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-05 05:45:14'),(23,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','Received file \"Faculty NIGHT.pdf\" from DESKTOP-VK35HOP to the Main PC.','success',NULL,'admin','2026-11-05 06:43:19'),(24,1,'DESKTOP-VK35HOP','192.168.214.10','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-05 10:07:27'),(25,1,'DESKTOP-VK35HOP','192.168.214.10','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-05 10:13:01'),(26,1,'DESKTOP-VK35HOP','192.168.214.10','File Distribution','File \"Screenshot 2026-10-26 100612.png\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-06 02:58:55'),(27,1,'DESKTOP-VK35HOP','192.168.214.10','File Distribution','Received file \"PUAAViC Desktop Wallpaper (3).png\" from DESKTOP-VK35HOP to the Main PC.','success',NULL,'admin','2026-11-06 02:59:37'),(28,1,'DESKTOP-VK35HOP','192.168.214.10','File Distribution','Received file \"Doc1.pdf\" from DESKTOP-VK35HOP to the Main PC.','success',NULL,'admin','2026-11-06 03:05:50'),(29,1,'DESKTOP-VK35HOP','192.168.214.10','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-06 05:39:06'),(30,1,'DESKTOP-VK35HOP','192.168.214.10','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-06 06:02:29'),(38,7,'DESKTOP-V861JB3','192.168.214.17','shutdown','shutdown request sent successfully to DESKTOP-V861JB3.','success',NULL,'admin','2026-11-06 08:55:31'),(42,7,'DESKTOP-V861JB3','192.168.214.17','shutdown','shutdown request sent successfully to DESKTOP-V861JB3.','success',NULL,'admin','2026-11-06 10:15:15'),(43,1,'DESKTOP-VK35HOP','192.168.214.8','File Distribution','File \"Screenshot 2026-10-26 115637.png\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-09 07:14:14'),(44,1,'DESKTOP-VK35HOP','192.168.214.8','File Distribution','File \"Screenshot 2026-10-19 103018.png\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-09 07:15:08'),(45,1,'DESKTOP-VK35HOP','192.168.214.8','File Distribution','Received file \"images.jpg\" from DESKTOP-VK35HOP to the Main PC.','success',NULL,'admin','2026-11-09 07:19:39'),(46,1,'DESKTOP-VK35HOP','192.168.214.8','File Distribution','Received file \"images.png\" from DESKTOP-VK35HOP to the Main PC.','success',NULL,'admin','2026-11-09 07:19:39'),(47,1,'DESKTOP-VK35HOP','192.168.214.8','restart','restart request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-09 07:21:01'),(48,1,'DESKTOP-VK35HOP','192.168.214.8','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-09 10:17:58'),(49,1,'DESKTOP-VK35HOP','192.168.214.3','File Distribution','File \"mkt4201.pptx\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-10 05:41:51'),(51,1,'DESKTOP-VK35HOP','192.168.214.3','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-10 10:09:04'),(52,1,'DESKTOP-VK35HOP','192.168.214.1','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-11 09:50:03'),(54,1,'DESKTOP-VK35HOP','192.168.214.1','restart','restart request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-12 03:40:09'),(55,1,'DESKTOP-VK35HOP','192.168.214.1','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-12 03:45:16'),(56,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"eFood - 2025 - Tahir - Nutritional Composition  Phytochemical Profile  Extraction Methods of Bioactive Components  and (1).pdf\" distribution failed for DESKTOP-VK35HOP.','failed','timed out','admin','2026-11-12 04:18:21'),(57,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"eFood - 2025 - Tahir - Nutritional Composition  Phytochemical Profile  Extraction Methods of Bioactive Components  and (1).pdf\" distribution failed for DESKTOP-VK35HOP.','failed','timed out','admin','2026-11-12 04:19:20'),(58,2,'DESKTOP-V861JB3','192.168.214.17','File Distribution','File \"eFood - 2025 - Tahir - Nutritional Composition  Phytochemical Profile  Extraction Methods of Bioactive Components  and (1).pdf\" distribution failed for DESKTOP-V861JB3.','failed','Selected PC is offline.','admin','2026-11-12 04:20:05'),(59,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"eFood - 2025 - Tahir - Nutritional Composition  Phytochemical Profile  Extraction Methods of Bioactive Components  and (1).pdf\" distribution failed for DESKTOP-VK35HOP.','failed','timed out','admin','2026-11-12 04:20:43'),(60,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"eFood - 2025 - Tahir - Nutritional Composition  Phytochemical Profile  Extraction Methods of Bioactive Components  and (1).pdf\" distribution failed for DESKTOP-VK35HOP.','failed','timed out','admin','2026-11-12 04:33:38'),(61,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"proposal ppt.pptx\" distribution failed for DESKTOP-VK35HOP.','failed','timed out','admin','2026-11-12 04:34:58'),(62,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"proposal ppt.pptx\" distribution failed for DESKTOP-VK35HOP.','failed','timed out','admin','2026-11-12 04:57:30'),(63,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"Note11.pdf\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-12 06:06:32'),(64,1,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','Received file \"images.png\" from DESKTOP-VK35HOP to the Main PC.','success',NULL,'admin','2026-11-12 06:09:31'),(65,2,'DESKTOP-V861JB3','192.168.214.17','File Distribution','File \"Note12.pdf\" distribution failed for DESKTOP-V861JB3.','failed','Selected PC is offline.','admin','2026-11-12 06:46:09'),(75,NULL,'Table 11',NULL,'Table Created','Table 11 was created.','success',NULL,'admin','2026-11-12 08:36:02'),(76,NULL,'Table 11',NULL,'Table Deleted','Table 11 was deleted. 0 PC(s) moved to Computer Lab 01.','success',NULL,'admin','2026-11-12 08:37:57'),(77,NULL,'Table 10',NULL,'Table Deleted','Table 10 was deleted. 0 PC(s) moved to Computer Lab 01.','success',NULL,'admin','2026-11-12 08:38:00'),(78,2,'DESKTOP-V861JB3','192.168.214.17','PC Removed from Table','DESKTOP-V861JB3 removed from Table 01.','success',NULL,'admin','2026-11-12 08:38:15'),(79,2,'DESKTOP-V861JB3','192.168.214.17','PC Assigned to Table','DESKTOP-V861JB3 assigned to Table 01.','success',NULL,'admin','2026-11-12 08:38:21'),(82,2,'DESKTOP-V861JB3','192.168.214.17','PC Updated','DESKTOP-V861JB3 details updated: operating system.','success',NULL,'admin','2026-11-12 09:57:36'),(83,1,'DESKTOP-VK35HOP','192.168.214.1','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-12 10:10:08'),(84,NULL,'DESKTOP-V861JB3','192.168.214.17','PC Deleted','DESKTOP-V861JB3 was removed from PC Inventory.','success',NULL,'admin','2026-11-13 03:41:01'),(85,6,'DESKTOP-VK35HOP','192.168.214.1','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-13 04:08:30'),(86,8,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"Note13.pdf\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-13 04:34:29'),(87,8,'DESKTOP-VK35HOP','192.168.214.1','PC Updated','DESKTOP-VK35HOP details updated: location.','success',NULL,'admin','2026-11-13 04:40:47'),(88,8,'DESKTOP-VK35HOP','192.168.214.1','PC Assigned to Table','DESKTOP-VK35HOP assigned to Table 01.','success',NULL,'admin','2026-11-13 04:40:47'),(89,8,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','Received file \"dm.docx\" from DESKTOP-VK35HOP to the Main PC.','success',NULL,'admin','2026-11-13 04:41:44'),(90,8,'DESKTOP-VK35HOP','192.168.214.1','File Distribution','File \"CPCM-Remote-Test.txt\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-13 06:22:23'),(91,NULL,'Table 09',NULL,'Table Created','Table 09 was created.','success',NULL,'admin','2026-11-13 06:22:37'),(93,8,'DESKTOP-VK35HOP','192.168.214.1','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-13 09:59:10'),(94,9,'DESKTOP-U3FPCOA','192.168.214.10','PC Updated','DESKTOP-U3FPCOA details updated: location.','success',NULL,'admin','2026-11-16 03:59:53'),(95,9,'DESKTOP-U3FPCOA','192.168.214.10','PC Assigned to Table','DESKTOP-U3FPCOA assigned to Table 02.','success',NULL,'admin','2026-11-16 03:59:53'),(96,8,'DESKTOP-VK35HOP','192.168.214.3','File Distribution','File \"CPCM_Simple_Explanation.pdf\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-16 04:03:51'),(97,9,'DESKTOP-U3FPCOA','192.168.214.10','File Distribution','File \"CPCM_Simple_Explanation.pdf\" successfully distributed to DESKTOP-U3FPCOA.','success',NULL,'admin','2026-11-16 04:03:52'),(98,10,'ws','192.168.214.3','PC Updated','ws details updated: location.','success',NULL,'admin','2026-11-16 04:40:51'),(99,10,'ws','192.168.214.3','PC Assigned to Table','ws assigned to Table 02.','success',NULL,'admin','2026-11-16 04:40:51'),(100,8,'DESKTOP-VK35HOP','192.168.214.3','File Distribution','Received file \"PUAAViC Desktop Wallpaper (3).png\" from DESKTOP-VK35HOP to Main PC folder \"DESKTOP-VK35HOP\".','success',NULL,'admin','2026-11-16 04:55:27'),(101,9,'DESKTOP-U3FPCOA','192.168.214.10','File Distribution','Received file \"LOGO.png\" from DESKTOP-U3FPCOA to Main PC folder \"DESKTOP-U3FPCOA\".','success',NULL,'admin','2026-11-16 04:55:43'),(102,9,'DESKTOP-U3FPCOA','192.168.214.10','shutdown','shutdown request sent successfully to DESKTOP-U3FPCOA.','success',NULL,'admin','2026-11-16 05:09:17'),(103,8,'DESKTOP-VK35HOP','192.168.214.3','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-16 05:13:26'),(104,8,'DESKTOP-VK35HOP','192.168.214.3','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-16 05:29:09'),(105,9,'DESKTOP-U3FPCOA','192.168.214.10','shutdown','shutdown request sent successfully to DESKTOP-U3FPCOA.','success',NULL,'admin','2026-11-16 05:29:09'),(106,9,'DESKTOP-U3FPCOA','192.168.214.10','PC Updated','DESKTOP-U3FPCOA details updated: location.','success',NULL,'admin','2026-11-16 05:33:22'),(107,9,'DESKTOP-U3FPCOA','192.168.214.10','PC Removed from Table','DESKTOP-U3FPCOA removed from Table 02.','success',NULL,'admin','2026-11-16 05:33:23'),(108,10,'ws','192.168.214.3','PC Updated','ws details updated: location.','success',NULL,'admin','2026-11-16 05:33:24'),(109,10,'ws','192.168.214.3','PC Removed from Table','ws removed from Table 02.','success',NULL,'admin','2026-11-16 05:33:24'),(110,8,'DESKTOP-VK35HOP','192.168.214.3','PC Updated','DESKTOP-VK35HOP details updated: location.','success',NULL,'admin','2026-11-16 05:33:27'),(111,8,'DESKTOP-VK35HOP','192.168.214.3','PC Removed from Table','DESKTOP-VK35HOP removed from Table 01.','success',NULL,'admin','2026-11-16 05:33:27'),(112,8,'DESKTOP-VK35HOP','192.168.214.3','PC Updated','DESKTOP-VK35HOP details updated: location.','success',NULL,'admin','2026-11-16 05:33:42'),(113,8,'DESKTOP-VK35HOP','192.168.214.3','PC Assigned to Table','DESKTOP-VK35HOP assigned to Table 02.','success',NULL,'admin','2026-11-16 05:33:42'),(114,8,'DESKTOP-VK35HOP','192.168.214.3','PC Updated','DESKTOP-VK35HOP details updated: location.','success',NULL,'admin','2026-11-16 05:33:45'),(115,8,'DESKTOP-VK35HOP','192.168.214.3','PC Removed from Table','DESKTOP-VK35HOP moved from Table 02 to Table 01.','success',NULL,'admin','2026-11-16 05:33:45'),(116,8,'DESKTOP-VK35HOP','192.168.214.3','PC Assigned to Table','DESKTOP-VK35HOP assigned to Table 01.','success',NULL,'admin','2026-11-16 05:33:45'),(117,9,'DESKTOP-U3FPCOA','192.168.214.10','PC Updated','DESKTOP-U3FPCOA details updated: location.','success',NULL,'admin','2026-11-16 05:33:48'),(118,9,'DESKTOP-U3FPCOA','192.168.214.10','PC Assigned to Table','DESKTOP-U3FPCOA assigned to Table 02.','success',NULL,'admin','2026-11-16 05:33:48'),(119,10,'ws','192.168.214.3','PC Updated','ws details updated: location.','success',NULL,'admin','2026-11-16 05:33:51'),(120,10,'ws','192.168.214.3','PC Assigned to Table','ws assigned to Table 02.','success',NULL,'admin','2026-11-16 05:33:51'),(121,8,'DESKTOP-VK35HOP','192.168.214.3','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-16 08:08:06'),(122,1,'DESKTOP-VK35HOP','192.168.214.3','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-16 10:09:58'),(123,11,'DESKTOP-VK35HOP','192.168.214.1','PC Updated','DESKTOP-VK35HOP details updated: location.','success',NULL,'admin','2026-11-17 09:40:49'),(124,11,'DESKTOP-VK35HOP','192.168.214.1','PC Assigned to Table','DESKTOP-VK35HOP assigned to Table 01.','success',NULL,'admin','2026-11-17 09:40:49'),(125,11,'DESKTOP-VK35HOP','192.168.214.1','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-17 10:08:42'),(126,12,'DESKTOP-VK35HOP','192.168.214.18','PC Updated','DESKTOP-VK35HOP details updated: location.','success',NULL,'admin','2026-11-19 09:25:41'),(127,12,'DESKTOP-VK35HOP','192.168.214.18','PC Assigned to Table','DESKTOP-VK35HOP assigned to Table 02.','success',NULL,'admin','2026-11-19 09:25:41'),(128,12,'DESKTOP-VK35HOP','192.168.214.18','PC Updated','DESKTOP-VK35HOP details updated: location.','success',NULL,'admin','2026-11-19 09:25:43'),(129,12,'DESKTOP-VK35HOP','192.168.214.18','PC Removed from Table','DESKTOP-VK35HOP moved from Table 02 to Table 01.','success',NULL,'admin','2026-11-19 09:25:43'),(130,12,'DESKTOP-VK35HOP','192.168.214.18','PC Assigned to Table','DESKTOP-VK35HOP assigned to Table 01.','success',NULL,'admin','2026-11-19 09:25:43'),(131,14,'WS1002','192.168.214.19','PC Updated','WS1002 details updated: location.','success',NULL,'admin','2026-11-20 03:00:50'),(132,14,'WS1002','192.168.214.19','PC Assigned to Table','WS1002 assigned to Table 03.','success',NULL,'admin','2026-11-20 03:00:50'),(133,13,'WS1001','192.168.214.20','PC Updated','WS1001 details updated: location.','success',NULL,'admin','2026-11-20 03:00:56'),(134,13,'WS1001','192.168.214.20','PC Assigned to Table','WS1001 assigned to Table 02.','success',NULL,'admin','2026-11-20 03:00:56'),(135,15,'WS1004','192.168.214.13','PC Updated','WS1004 details updated: location.','success',NULL,'admin','2026-11-20 03:01:00'),(136,15,'WS1004','192.168.214.13','PC Assigned to Table','WS1004 assigned to Table 02.','success',NULL,'admin','2026-11-20 03:01:00'),(137,3,'ws','192.168.214.3','PC Updated','ws details updated: location.','success',NULL,'admin','2026-11-20 03:02:56'),(138,3,'ws','192.168.214.3','PC Removed from Table','ws removed from Table 02.','success',NULL,'admin','2026-11-20 03:02:56'),(139,2,'DESKTOP-U3FPCOA','fe80::3197:ad61:5b3:bc85%2','PC Updated','DESKTOP-U3FPCOA details updated: location.','success',NULL,'admin','2026-11-20 03:02:58'),(140,2,'DESKTOP-U3FPCOA','fe80::3197:ad61:5b3:bc85%2','PC Removed from Table','DESKTOP-U3FPCOA removed from Table 02.','success',NULL,'admin','2026-11-20 03:02:58'),(141,13,'WS1001','192.168.214.20','PC Updated','WS1001 details updated: location.','success',NULL,'admin','2026-11-20 03:03:00'),(142,13,'WS1001','192.168.214.20','PC Removed from Table','WS1001 removed from Table 02.','success',NULL,'admin','2026-11-20 03:03:00'),(143,15,'WS1004','192.168.214.13','PC Updated','WS1004 details updated: location.','success',NULL,'admin','2026-11-20 03:03:02'),(144,15,'WS1004','192.168.214.13','PC Removed from Table','WS1004 removed from Table 02.','success',NULL,'admin','2026-11-20 03:03:02'),(145,13,'WS1001','192.168.214.20','PC Updated','WS1001 details updated: location.','success',NULL,'admin','2026-11-20 03:03:05'),(146,13,'WS1001','192.168.214.20','PC Assigned to Table','WS1001 assigned to Table 01.','success',NULL,'admin','2026-11-20 03:03:05'),(147,13,'WS1001','192.168.214.20','PC Updated','WS1001 details updated: location.','success',NULL,'admin','2026-11-20 03:03:07'),(148,13,'WS1001','192.168.214.20','PC Removed from Table','WS1001 moved from Table 01 to Table 02.','success',NULL,'admin','2026-11-20 03:03:07'),(149,13,'WS1001','192.168.214.20','PC Assigned to Table','WS1001 assigned to Table 02.','success',NULL,'admin','2026-11-20 03:03:07'),(150,2,'DESKTOP-U3FPCOA','fe80::3197:ad61:5b3:bc85%2','PC Updated','DESKTOP-U3FPCOA details updated: IP address, location.','success',NULL,'admin','2026-11-20 03:04:39'),(151,2,'DESKTOP-U3FPCOA','fe80::3197:ad61:5b3:bc85%2','PC Assigned to Table','DESKTOP-U3FPCOA assigned to Table 02.','success',NULL,'admin','2026-11-20 03:04:39'),(152,15,'WS1004','192.168.214.13','PC Updated','WS1004 details updated: location.','success',NULL,'admin','2026-11-20 03:06:30'),(153,15,'WS1004','192.168.214.13','PC Assigned to Table','WS1004 assigned to Table 02.','success',NULL,'admin','2026-11-20 03:06:30'),(154,3,'ws','192.168.214.3','PC Updated','ws details updated: location.','success',NULL,'admin','2026-11-20 03:06:32'),(155,3,'ws','192.168.214.3','PC Assigned to Table','ws assigned to Table 02.','success',NULL,'admin','2026-11-20 03:06:33'),(156,2,'DESKTOP-U3FPCOA','192.168.214.10','File Distribution','File \"CPCM_Simple_Explanation.pdf\" successfully distributed to DESKTOP-U3FPCOA.','success',NULL,'admin','2026-11-20 03:16:41'),(157,3,'ws','192.168.214.3','File Distribution','File \"CPCM_Simple_Explanation.pdf\" successfully distributed to ws.','success',NULL,'admin','2026-11-20 03:16:41'),(158,12,'DESKTOP-VK35HOP','192.168.214.18','File Distribution','File \"CPCM_Simple_Explanation.pdf\" successfully distributed to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-20 03:16:41'),(159,14,'WS1002','192.168.214.19','File Distribution','File \"Screenshot 2026-10-19 133735.png\" successfully distributed to WS1002.','success',NULL,'admin','2026-11-20 03:45:09'),(160,15,'WS1004','192.168.214.13','File Distribution','File \"Screenshot 2026-10-19 133318.png\" successfully distributed to WS1004.','success',NULL,'admin','2026-11-20 03:52:50'),(161,13,'WS1001','192.168.214.20','shutdown','shutdown request sent successfully to WS1001.','success',NULL,'admin','2026-11-20 04:46:50'),(162,2,'DESKTOP-U3FPCOA','192.168.214.10','shutdown','shutdown request sent successfully to DESKTOP-U3FPCOA.','success',NULL,'admin','2026-11-20 04:47:38'),(163,3,'ws','192.168.214.3','shutdown','shutdown request sent successfully to ws.','success',NULL,'admin','2026-11-20 04:47:38'),(164,12,'DESKTOP-VK35HOP','192.168.214.18','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-20 04:47:38'),(165,13,'WS1001','192.168.214.20','shutdown','shutdown request sent successfully to WS1001.','success',NULL,'admin','2026-11-20 04:47:38'),(166,14,'WS1002','192.168.214.19','shutdown','shutdown request sent successfully to WS1002.','success',NULL,'admin','2026-11-20 04:47:38'),(167,15,'WS1004','192.168.214.13','shutdown','shutdown request sent successfully to WS1004.','success',NULL,'admin','2026-11-20 04:47:38'),(168,12,'DESKTOP-VK35HOP','fe80::a7eb:b6b2:5ef9:1940%2','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-20 05:43:01'),(169,3,'ws','192.168.214.3','shutdown','shutdown request sent successfully to ws.','success',NULL,'admin','2026-11-20 06:12:10'),(170,12,'DESKTOP-VK35HOP','fe80::a7eb:b6b2:5ef9:1940%2','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-20 06:12:10'),(171,15,'WS1004','192.168.214.13','shutdown','shutdown request sent successfully to WS1004.','success',NULL,'admin','2026-11-20 06:12:10'),(172,14,'WS1002','fe80::9bd9:9658:eb92:8aae%2','shutdown','shutdown request sent successfully to WS1002.','success',NULL,'admin','2026-11-20 06:16:03'),(173,2,'DESKTOP-U3FPCOA','192.168.214.10','shutdown','shutdown request sent successfully to DESKTOP-U3FPCOA.','success',NULL,'admin','2026-11-20 06:18:01'),(174,14,'WS1002','fe80::9bd9:9658:eb92:8aae%2','shutdown','shutdown request sent successfully to WS1002.','success',NULL,'admin','2026-11-20 06:18:01'),(175,13,'WS1001','fe80::db88:340d:f1df:c3ca%2','shutdown','shutdown request sent successfully to WS1001.','success',NULL,'admin','2026-11-20 06:38:08'),(182,3,'ws','192.168.214.3','shutdown','shutdown request sent successfully to ws.','success',NULL,'admin','2026-11-23 02:37:41'),(183,12,'DESKTOP-VK35HOP','fe80::a7eb:b6b2:5ef9:1940%2','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-23 05:25:37'),(184,2,'DESKTOP-U3FPCOA','192.168.214.10','PC Updated','DESKTOP-U3FPCOA details updated: location.','success',NULL,'admin','2026-11-23 07:27:13'),(185,2,'DESKTOP-U3FPCOA','192.168.214.10','PC Removed from Table','DESKTOP-U3FPCOA moved from Table 02 to Table 01.','success',NULL,'admin','2026-11-23 07:27:13'),(186,2,'DESKTOP-U3FPCOA','192.168.214.10','PC Assigned to Table','DESKTOP-U3FPCOA assigned to Table 01.','success',NULL,'admin','2026-11-23 07:27:14'),(187,3,'ws','192.168.214.3','PC Updated','ws details updated: location.','success',NULL,'admin','2026-11-23 07:27:15'),(188,3,'ws','192.168.214.3','PC Removed from Table','ws moved from Table 02 to Table 01.','success',NULL,'admin','2026-11-23 07:27:15'),(189,3,'ws','192.168.214.3','PC Assigned to Table','ws assigned to Table 01.','success',NULL,'admin','2026-11-23 07:27:15'),(190,13,'WS1001','fe80::db88:340d:f1df:c3ca%2','PC Updated','WS1001 details updated: location.','success',NULL,'admin','2026-11-23 07:27:17'),(191,13,'WS1001','fe80::db88:340d:f1df:c3ca%2','PC Removed from Table','WS1001 moved from Table 02 to Table 01.','success',NULL,'admin','2026-11-23 07:27:17'),(192,13,'WS1001','fe80::db88:340d:f1df:c3ca%2','PC Assigned to Table','WS1001 assigned to Table 01.','success',NULL,'admin','2026-11-23 07:27:17'),(193,15,'WS1004','192.168.214.13','PC Updated','WS1004 details updated: location.','success',NULL,'admin','2026-11-23 07:27:19'),(194,15,'WS1004','192.168.214.13','PC Removed from Table','WS1004 moved from Table 02 to Table 01.','success',NULL,'admin','2026-11-23 07:27:19'),(195,15,'WS1004','192.168.214.13','PC Assigned to Table','WS1004 assigned to Table 01.','success',NULL,'admin','2026-11-23 07:27:19'),(196,12,'DESKTOP-VK35HOP','192.168.214.4','PC Updated','DESKTOP-VK35HOP details updated: location.','success',NULL,'admin','2026-11-23 07:27:23'),(197,12,'DESKTOP-VK35HOP','192.168.214.4','PC Removed from Table','DESKTOP-VK35HOP moved from Table 01 to Table 03.','success',NULL,'admin','2026-11-23 07:27:23'),(198,12,'DESKTOP-VK35HOP','192.168.214.4','PC Assigned to Table','DESKTOP-VK35HOP assigned to Table 03.','success',NULL,'admin','2026-11-23 07:27:23'),(199,14,'WS1002','fe80::9bd9:9658:eb92:8aae%2','PC Updated','WS1002 details updated: location.','success',NULL,'admin','2026-11-23 07:27:28'),(200,14,'WS1002','fe80::9bd9:9658:eb92:8aae%2','PC Removed from Table','WS1002 moved from Table 03 to Table 04.','success',NULL,'admin','2026-11-23 07:27:29'),(201,14,'WS1002','fe80::9bd9:9658:eb92:8aae%2','PC Assigned to Table','WS1002 assigned to Table 04.','success',NULL,'admin','2026-11-23 07:27:29'),(233,12,'DESKTOP-VK35HOP','192.168.214.4','shutdown','shutdown request failed for DESKTOP-VK35HOP.','failed','PC is offline in MeshCentral.','admin','2026-11-23 08:32:48'),(234,12,'DESKTOP-VK35HOP','192.168.214.4','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-23 08:35:33'),(235,12,'DESKTOP-VK35HOP','192.168.214.3','shutdown','shutdown request sent successfully to DESKTOP-VK35HOP.','success',NULL,'admin','2026-11-23 10:09:47');
/*!40000 ALTER TABLE `activity_logs_pre_renumber` ENABLE KEYS */;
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
) ENGINE=InnoDB AUTO_INCREMENT=15 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `approved_software`
--

LOCK TABLES `approved_software` WRITE;
/*!40000 ALTER TABLE `approved_software` DISABLE KEYS */;
INSERT INTO `approved_software` VALUES (7,'Google chrome','157.0.8103.39','Google Chrome web browser for Windows 64-bit computers.','1793763610328-googlechromestandaloneenterprise64__1_.msi',1,'2026-11-04 03:40:11','software-packages/1793763610328-googlechromestandaloneenterprise64__1_.msi',NULL,NULL),(8,'Mozilla Firefox ESR','140.5.0','Mozilla Firefox ESR 64-bit web browser for Windows.','1793768920963-Firefox_Setup_159.0.1.msi',1,'2026-11-04 05:08:41','software-packages/1793768920963-Firefox_Setup_159.0.1.msi',NULL,NULL),(9,'7-Zip','26.00','7-Zip file archiver for Windows 64-bit systems.','1793771953255-7z2605-x64.msi',1,'2026-11-04 05:59:13','software-packages/1793771953255-7z2605-x64.msi',NULL,NULL),(10,'VLC Media Player','3.0.24','Free multimedia player supporting many audio and video formats.','1793851849241-vlc-3.0.24-win64.exe',1,'2026-11-05 04:10:49','software-packages/1793851849241-vlc-3.0.24-win64.exe',NULL,'/S'),(11,'Visual Studio Code','1.142.0','Source code editor for software development.','1793851980702-VSCodeUserSetup-x64-1.142.0.exe',1,'2026-11-05 04:13:05','software-packages/1793851980702-VSCodeUserSetup-x64-1.142.0.exe',NULL,NULL),(12,'XAMPP','8.5.12','XAMPP is a free and open-source web server solution stack that includes Apache, MariaDB, PHP and phpMyAdmin. It is used for local web development and testing.','1794456003037-xampp-windows-x64-8.5.12-0-VS17-installer.exe',1,'2026-11-12 04:00:03','software-packages/1794456003037-xampp-windows-x64-8.5.12-0-VS17-installer.exe',NULL,NULL),(13,'MySQL Workbench','26.10.0','MySQL Workbench is a visual database design and administration tool used to manage MySQL databases, execute SQL queries, and design database schemas.','1794549704011-mysql-workbench-26.10.0-winx64.msi',1,'2026-11-13 06:01:45','software-packages/1794549704011-mysql-workbench-26.10.0-winx64.msi',NULL,'/qn /norestart'),(14,'Node.js','v26.13.1 LTS','Node.js is an open-source JavaScript runtime environment used to develop backend applications, APIs, web servers and server-side applications.','1794802258423-node-v26.13.1-x64.msi',1,'2026-11-16 04:10:58','software-packages/1794802258423-node-v26.13.1-x64.msi',NULL,'/qn /norestart');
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
) ENGINE=InnoDB AUTO_INCREMENT=102 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `file_transfers`
--

LOCK TABLES `file_transfers` WRITE;
/*!40000 ALTER TABLE `file_transfers` DISABLE KEYS */;
INSERT INTO `file_transfers` VALUES (47,1,'CPCM_Simple_Explanation.pdf','2b0f25f9-ea5d-4823-8c98-ff589bb1568a.pdf',30163,'completed',NULL,'2026-11-16 04:03:51','2026-11-16 04:03:52'),(48,1,'CPCM_Simple_Explanation.pdf','2f277f0e-9387-4ad6-b46c-768503d63d7b.pdf',30163,'completed',NULL,'2026-11-20 03:16:40','2026-11-20 03:16:41'),(49,2,'CPCM_Simple_Explanation.pdf','2f277f0e-9387-4ad6-b46c-768503d63d7b.pdf',30163,'completed',NULL,'2026-11-20 03:16:40','2026-11-20 03:16:41'),(51,3,'CPCM_Simple_Explanation.pdf','2f277f0e-9387-4ad6-b46c-768503d63d7b.pdf',30163,'pending',NULL,'2026-11-20 03:16:40',NULL),(52,4,'CPCM_Simple_Explanation.pdf','2f277f0e-9387-4ad6-b46c-768503d63d7b.pdf',30163,'pending',NULL,'2026-11-20 03:16:40',NULL),(53,5,'CPCM_Simple_Explanation.pdf','2f277f0e-9387-4ad6-b46c-768503d63d7b.pdf',30163,'pending',NULL,'2026-11-20 03:16:40',NULL),(54,3,'Screenshot 2026-10-22 134443.png','8d1d724b-9ddb-4816-aba7-4880dbc27b3d.png',84978,'pending',NULL,'2026-11-20 03:22:39',NULL),(55,4,'Screenshot 2026-10-22 134443.png','8d1d724b-9ddb-4816-aba7-4880dbc27b3d.png',84978,'pending',NULL,'2026-11-20 03:22:39',NULL),(56,4,'Screenshot 2026-10-19 133735.png','23680aa4-0033-482d-9c70-06fcdb218e19.png',134918,'completed',NULL,'2026-11-20 03:45:09','2026-11-20 03:45:10'),(57,3,'Screenshot 2026-10-20 094322.png','491bffe0-eba9-4164-b4a5-9a4db3f5966e.png',330801,'pending',NULL,'2026-11-20 03:45:46',NULL),(58,3,'Screenshot 2026-10-21 124622.png','87f86939-614c-42c6-994c-210fb1e281bf.png',1386288,'pending',NULL,'2026-11-20 03:49:42',NULL),(59,5,'Screenshot 2026-10-19 133318.png','1cd29fd2-e3aa-42a1-a9b8-284ae47428bc.png',137294,'completed',NULL,'2026-11-20 03:52:50','2026-11-20 03:52:50'),(60,3,'Screenshot 2026-10-19 133318.png','90ddb64c-e3bd-4de8-b37d-6d25d4d525e2.png',137294,'pending',NULL,'2026-11-20 04:44:51',NULL),(99,6,'Note11.pdf','8079790a-9df1-4b94-a243-870d39e84b11.pdf',707475,'completed',NULL,'2026-11-27 07:29:25','2026-11-27 07:29:25'),(100,7,'Note11.pdf','8079790a-9df1-4b94-a243-870d39e84b11.pdf',707475,'completed',NULL,'2026-11-27 07:29:25','2026-11-27 07:29:26'),(101,8,'Note11.pdf','8079790a-9df1-4b94-a243-870d39e84b11.pdf',707475,'completed',NULL,'2026-11-27 07:29:25','2026-11-27 07:29:26');
/*!40000 ALTER TABLE `file_transfers` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `notifications`
--

DROP TABLE IF EXISTS `notifications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `notifications` (
  `id` int NOT NULL AUTO_INCREMENT,
  `title` varchar(150) NOT NULL,
  `message` text NOT NULL,
  `type` enum('success','warning','error','info') DEFAULT 'info',
  `category` varchar(50) DEFAULT 'System',
  `pc_id` int DEFAULT NULL,
  `pc_name` varchar(100) DEFAULT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `location` varchar(100) DEFAULT NULL,
  `is_read` tinyint(1) DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_notifications_read` (`is_read`),
  KEY `idx_notifications_created` (`created_at`),
  KEY `idx_notifications_category` (`category`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `notifications`
--

LOCK TABLES `notifications` WRITE;
/*!40000 ALTER TABLE `notifications` DISABLE KEYS */;
/*!40000 ALTER TABLE `notifications` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `pcs`
--

DROP TABLE IF EXISTS `pcs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `pcs` (
  `id` int NOT NULL AUTO_INCREMENT,
  `display_id` int NOT NULL,
  `pc_number` int DEFAULT NULL,
  `pc_name` varchar(100) NOT NULL,
  `ip_address` varchar(45) NOT NULL,
  `location` varchar(150) DEFAULT NULL,
  `os` varchar(100) DEFAULT NULL,
  `status` enum('online','offline','unknown') DEFAULT 'unknown',
  `last_seen` datetime DEFAULT NULL,
  `meshcentral_node_id` varchar(255) DEFAULT NULL,
  `position_slot` int DEFAULT NULL,
  `location_id` int DEFAULT NULL,
  `slot` varchar(50) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_pcs_display_id` (`display_id`),
  UNIQUE KEY `meshcentral_node_id` (`meshcentral_node_id`),
  UNIQUE KEY `uq_location_slot` (`location_id`,`slot`),
  KEY `idx_pcs_location_slot` (`location`,`position_slot`),
  CONSTRAINT `chk_pcs_position_slot` CHECK (((`position_slot` is null) or (`position_slot` between 1 and 6)))
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `pcs`
--

LOCK TABLES `pcs` WRITE;
/*!40000 ALTER TABLE `pcs` DISABLE KEYS */;
INSERT INTO `pcs` VALUES (1,1,NULL,'DESKTOP-U3FPCOA','192.168.214.10','Table 01','Microsoft Windows 11 Home - 25H2/26200','offline','2026-11-20 11:51:23','node//aSz4Mbdgzd89pRLaqEWHGWwjM68@tFpk05kz37BERW0za400gR6P@3kuDLmwL8kZ',1,NULL,NULL),(2,2,NULL,'ws','192.168.214.3','Table 01','Microsoft Windows 11 Home - 26H2/26300','offline','2026-11-26 13:58:32','node//ZthXUEkG4RoWqrYNx@ZJSnrVK@jA8E6SrJB5h3kNZ$saeTwyGjq3q9GRUbV50yls',2,NULL,NULL),(3,3,NULL,'WS1001','192.168.214.20','Table 01','Microsoft Windows 11 Pro - 25H2/26200','offline','2026-11-20 12:10:56','node//ydTLV$fKQTUAX5tt6e$i45DdVFJaufveZxtizpRmou15B0G@G$$GCZN6x6s$lAOS',3,NULL,NULL),(4,4,NULL,'WS1002','192.168.214.19','Table 04','Microsoft Windows 11 Home - 25H2/26200','offline','2026-11-20 11:48:23','node//yaqFr3aY$SOk@Ag3kwKDqkOfHWLT1mNDiTDAoDAcVK$sDLlInBKxJeqHZz3$vhLW',2,NULL,NULL),(5,5,NULL,'WS1004','192.168.214.13','Table 01','Microsoft Windows 11 Home - 25H2/26200','offline','2026-11-26 15:04:18','node//d$wl@EDHWxg02khwAeSdPoK8aL36wg2WLUHwZ7DXGmclhkgYkBQQYo$pV2cljToT',4,NULL,NULL),(6,6,NULL,'DESKTOP-VK35HOP','192.168.214.2','Table 03','Microsoft Windows 11 Home - 25H2/26200','offline','2026-11-27 13:41:02','node//g68fKIu$rCOhQLeteYyfb7ZOYkPYsHmUWiJTpXfXVBODerzvj0wn96RMqj7grPZ6',5,NULL,NULL),(7,7,NULL,'DESKTOP-2L0VE83','192.168.214.4','Table 06','Microsoft Windows 11 Home - 25H2/26200','offline','2026-11-27 13:44:43','node//iOf7r2@K2y2h2SgQrN6OqT0v8UMsp4RDaUpEaY5Ai1Hn@PNSc2VtKKgupzd1JCRO',1,NULL,NULL),(8,8,NULL,'DESKTOP-T7C9VJU','192.168.214.5','Table 06','Microsoft Windows 11 Home - 25H2/26200','offline','2026-11-27 13:41:03','node//$o3l5AIjv7Ui8brcAn0IPW4TZktI0su9c8C8bTRcpXaFWV$pvuFffLYP00USPGm@',2,NULL,NULL);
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
-- Table structure for table `pcs_pre_renumber`
--

DROP TABLE IF EXISTS `pcs_pre_renumber`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `pcs_pre_renumber` (
  `id` int NOT NULL DEFAULT '0',
  `display_id` int NOT NULL,
  `pc_number` int DEFAULT NULL,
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
-- Dumping data for table `pcs_pre_renumber`
--

LOCK TABLES `pcs_pre_renumber` WRITE;
/*!40000 ALTER TABLE `pcs_pre_renumber` DISABLE KEYS */;
INSERT INTO `pcs_pre_renumber` VALUES (2,1,NULL,'DESKTOP-U3FPCOA','192.168.214.10','Table 01','Microsoft Windows 11 Home - 25H2/26200','offline','2026-11-20 11:51:23','node//aSz4Mbdgzd89pRLaqEWHGWwjM68@tFpk05kz37BERW0za400gR6P@3kuDLmwL8kZ'),(3,2,NULL,'ws','192.168.214.3','Table 01','Microsoft Windows 11 Home - 26H2/26300','online','2026-11-26 09:54:10','node//ZthXUEkG4RoWqrYNx@ZJSnrVK@jA8E6SrJB5h3kNZ$saeTwyGjq3q9GRUbV50yls'),(12,3,NULL,'DESKTOP-VK35HOP','192.168.214.3','Table 03','Microsoft Windows 11 Home - 25H2/26200','offline','2026-11-23 15:42:50','node//g68fKIu$rCOhQLeteYyfb7ZOYkPYsHmUWiJTpXfXVBODerzvj0wn96RMqj7grPZ6'),(13,4,NULL,'WS1001','192.168.214.20','Table 01','Microsoft Windows 11 Pro - 25H2/26200','offline','2026-11-20 12:10:56','node//ydTLV$fKQTUAX5tt6e$i45DdVFJaufveZxtizpRmou15B0G@G$$GCZN6x6s$lAOS'),(14,5,NULL,'WS1002','192.168.214.19','Table 04','Microsoft Windows 11 Home - 25H2/26200','offline','2026-11-20 11:48:23','node//yaqFr3aY$SOk@Ag3kwKDqkOfHWLT1mNDiTDAoDAcVK$sDLlInBKxJeqHZz3$vhLW'),(15,6,NULL,'WS1004','192.168.214.13','Table 01','Microsoft Windows 11 Home - 25H2/26200','online','2026-11-26 10:01:03','node//d$wl@EDHWxg02khwAeSdPoK8aL36wg2WLUHwZ7DXGmclhkgYkBQQYo$pV2cljToT');
/*!40000 ALTER TABLE `pcs_pre_renumber` ENABLE KEYS */;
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
) ENGINE=InnoDB AUTO_INCREMENT=127 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `software_install_requests`
--

LOCK TABLES `software_install_requests` WRITE;
/*!40000 ALTER TABLE `software_install_requests` DISABLE KEYS */;
INSERT INTO `software_install_requests` VALUES (50,8,'2026-11-05 03:17:51','admin'),(52,9,'2026-11-05 03:42:00','admin'),(54,7,'2026-11-05 04:04:03','admin'),(57,10,'2026-11-05 05:15:24','admin'),(58,10,'2026-11-05 05:24:49','admin'),(59,10,'2026-11-06 02:58:21','admin'),(60,10,'2026-11-06 05:42:35','admin'),(61,11,'2026-11-06 05:44:42','admin'),(62,10,'2026-11-06 05:47:16','admin'),(69,11,'2026-11-06 09:20:16','admin'),(70,12,'2026-11-12 04:08:07','admin'),(71,13,'2026-11-13 06:04:05','admin'),(72,11,'2026-11-16 04:05:27','admin'),(73,14,'2026-11-16 04:11:46','admin'),(74,9,'2026-11-16 07:17:11','admin'),(75,9,'2026-11-20 03:26:34','admin'),(76,9,'2026-11-20 03:41:44','admin'),(77,9,'2026-11-20 03:52:12','admin'),(78,9,'2026-11-20 03:57:47','admin'),(126,9,'2026-11-27 07:40:30','admin');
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
) ENGINE=InnoDB AUTO_INCREMENT=130 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `software_install_targets`
--

LOCK TABLES `software_install_targets` WRITE;
/*!40000 ALTER TABLE `software_install_targets` DISABLE KEYS */;
INSERT INTO `software_install_targets` VALUES (72,72,1,'DESKTOP-U3FPCOA','Success','Installer copied to C:\\CPCM\\CPCM-Installers\\1793851980702-VSCodeUserSetup-x64-1.142.0.exe on DESKTOP-U3FPCOA.','2026-11-16 09:35:27','2026-11-16 09:38:48'),(74,73,1,'DESKTOP-U3FPCOA','Success','Installer copied to C:\\CPCM\\CPCM-Installers\\1794802258423-node-v26.13.1-x64.msi on DESKTOP-U3FPCOA.','2026-11-16 09:44:49','2026-11-16 09:47:53'),(76,74,1,'DESKTOP-U3FPCOA','Failed','PC is offline. Please turn on the PC and try again.',NULL,'2026-11-16 12:47:11'),(77,75,1,'DESKTOP-U3FPCOA','Success','Installer copied to C:\\CPCM\\CPCM-Installers\\1793771953255-7z2605-x64.msi on DESKTOP-U3FPCOA.','2026-11-20 08:56:34','2026-11-20 08:59:34'),(78,75,2,'ws','Success','Installer copied to C:\\CPCM\\CPCM-Installers\\1793771953255-7z2605-x64.msi on ws.','2026-11-20 08:59:34','2026-11-20 09:02:34'),(80,75,3,'WS1001','Failed','Remote installer preparation/upload failed (step: checking folder in File Explorer): Installer folder could not be created or accessed: C:\\CPCM\\CPCM-Installers','2026-11-20 09:05:35','2026-11-20 09:08:35'),(81,75,4,'WS1002','Failed','Interrupted: server restarted before installation finished.','2026-11-20 09:08:35','2026-11-20 09:10:54'),(82,75,5,'WS1004','Failed','Interrupted: server restarted before installation finished.',NULL,'2026-11-20 09:10:54'),(83,76,3,'WS1001','Failed','WS1001 is offline or its MeshCentral agent is not connected. Please turn on the PC and try again.','2026-11-20 09:11:44','2026-11-20 09:17:44'),(84,76,4,'WS1002','Success','Installer copied to C:\\CPCM\\CPCM-Installers\\1793771953255-7z2605-x64.msi on WS1002.','2026-11-20 09:17:44','2026-11-20 09:20:44'),(85,77,5,'WS1004','Success','Installer copied to C:\\CPCM\\CPCM-Installers\\1793771953255-7z2605-x64.msi on WS1004.','2026-11-20 09:22:12','2026-11-20 09:25:12'),(86,78,3,'WS1001','Failed','WS1001 is offline or its MeshCentral agent is not connected. Please turn on the PC and try again.','2026-11-20 09:27:47','2026-11-20 09:33:47'),(128,126,7,'DESKTOP-2L0VE83','Success','Installer copied to C:\\CPCM\\CPCM-Installers\\1793771953255-7z2605-x64.msi on DESKTOP-2L0VE83.','2026-11-27 13:10:30','2026-11-27 13:13:30'),(129,126,8,'DESKTOP-T7C9VJU','Success','Installer copied to C:\\CPCM\\CPCM-Installers\\1793771953255-7z2605-x64.msi on DESKTOP-T7C9VJU.','2026-11-27 13:13:30','2026-11-27 13:16:30');
/*!40000 ALTER TABLE `software_install_targets` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `targets_pre_renumber`
--

DROP TABLE IF EXISTS `targets_pre_renumber`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `targets_pre_renumber` (
  `id` int NOT NULL DEFAULT '0',
  `request_id` int NOT NULL,
  `pc_id` int NOT NULL,
  `pc_name` varchar(100) NOT NULL,
  `status` enum('Pending','In Progress','Success','Failed') NOT NULL DEFAULT 'Pending',
  `message` varchar(500) DEFAULT 'Waiting for an installation agent',
  `started_at` datetime DEFAULT NULL,
  `completed_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `targets_pre_renumber`
--

LOCK TABLES `targets_pre_renumber` WRITE;
/*!40000 ALTER TABLE `targets_pre_renumber` DISABLE KEYS */;
INSERT INTO `targets_pre_renumber` VALUES (50,50,1,'DESKTOP-VK35HOP','Success','Installer copied to C:\\CPCM-Installers\\1793768920963-Firefox_Setup_159.0.1.msi on DESKTOP-VK35HOP.','2026-11-05 08:47:51','2026-11-05 08:48:00'),(52,52,1,'DESKTOP-VK35HOP','Success','Installer copied to C:\\CPCM-Installers\\1793771953255-7z2605-x64.msi on DESKTOP-VK35HOP.','2026-11-05 09:12:00','2026-11-05 09:12:01'),(54,54,1,'DESKTOP-VK35HOP','Success','Installer copied to C:\\CPCM-Installers\\1793763610328-googlechromestandaloneenterprise64__1_.msi on DESKTOP-VK35HOP.','2026-11-05 09:34:03','2026-11-05 09:34:17'),(57,57,1,'DESKTOP-VK35HOP','Success','Installer copied to C:\\CPCM-Installers\\1793851849241-vlc-3.0.24-win64.exe on DESKTOP-VK35HOP.','2026-11-05 10:45:24','2026-11-05 10:45:28'),(58,58,1,'DESKTOP-VK35HOP','Success','Installer copied to C:\\CPCM\\CPCM-Installers\\1793851849241-vlc-3.0.24-win64.exe on DESKTOP-VK35HOP.','2026-11-05 10:54:49','2026-11-05 10:54:53'),(59,59,1,'DESKTOP-VK35HOP','Success','Installer copied to C:\\CPCM\\CPCM-Installers\\1793851849241-vlc-3.0.24-win64.exe on DESKTOP-VK35HOP.','2026-11-06 08:28:21','2026-11-06 08:28:25'),(60,60,1,'DESKTOP-VK35HOP','Failed','Remote installer preparation/upload failed: Unable to route','2026-11-06 11:12:35','2026-11-06 11:12:35'),(61,61,1,'DESKTOP-VK35HOP','Failed','Remote installer preparation/upload failed: Unable to route','2026-11-06 11:14:42','2026-11-06 11:14:42'),(62,62,1,'DESKTOP-VK35HOP','Success','Installer copied to C:\\CPCM\\CPCM-Installers\\1793851849241-vlc-3.0.24-win64.exe on DESKTOP-VK35HOP.','2026-11-06 11:17:16','2026-11-06 11:17:20'),(69,69,7,'DESKTOP-V861JB3','Success','Installer copied to C:\\CPCM\\CPCM-Installers\\1793851980702-VSCodeUserSetup-x64-1.142.0.exe on DESKTOP-V861JB3.','2026-11-06 14:50:16','2026-11-06 14:53:37'),(70,70,1,'DESKTOP-VK35HOP','Success','Installer copied to C:\\CPCM\\CPCM-Installers\\1794456003037-xampp-windows-x64-8.5.12-0-VS17-installer.exe on DESKTOP-VK35HOP.','2026-11-12 09:38:07','2026-11-12 09:41:24'),(71,71,8,'DESKTOP-VK35HOP','Success','Installer copied to C:\\CPCM\\CPCM-Installers\\1794549704011-mysql-workbench-26.10.0-winx64.msi on DESKTOP-VK35HOP.','2026-11-13 11:34:05','2026-11-13 11:37:29'),(72,72,9,'DESKTOP-U3FPCOA','Success','Installer copied to C:\\CPCM\\CPCM-Installers\\1793851980702-VSCodeUserSetup-x64-1.142.0.exe on DESKTOP-U3FPCOA.','2026-11-16 09:35:27','2026-11-16 09:38:48'),(73,73,8,'DESKTOP-VK35HOP','Success','Installer copied to C:\\CPCM\\CPCM-Installers\\1794802258423-node-v26.13.1-x64.msi on DESKTOP-VK35HOP.','2026-11-16 09:41:46','2026-11-16 09:44:49'),(74,73,9,'DESKTOP-U3FPCOA','Success','Installer copied to C:\\CPCM\\CPCM-Installers\\1794802258423-node-v26.13.1-x64.msi on DESKTOP-U3FPCOA.','2026-11-16 09:44:49','2026-11-16 09:47:53'),(75,74,8,'DESKTOP-VK35HOP','Success','Installer copied to C:\\CPCM\\CPCM-Installers\\1793771953255-7z2605-x64.msi on DESKTOP-VK35HOP.','2026-11-16 12:47:11','2026-11-16 12:50:11'),(76,74,9,'DESKTOP-U3FPCOA','Failed','PC is offline. Please turn on the PC and try again.',NULL,'2026-11-16 12:47:11'),(77,75,2,'DESKTOP-U3FPCOA','Success','Installer copied to C:\\CPCM\\CPCM-Installers\\1793771953255-7z2605-x64.msi on DESKTOP-U3FPCOA.','2026-11-20 08:56:34','2026-11-20 08:59:34'),(78,75,3,'ws','Success','Installer copied to C:\\CPCM\\CPCM-Installers\\1793771953255-7z2605-x64.msi on ws.','2026-11-20 08:59:34','2026-11-20 09:02:34'),(79,75,12,'DESKTOP-VK35HOP','Success','Installer copied to C:\\CPCM\\CPCM-Installers\\1793771953255-7z2605-x64.msi on DESKTOP-VK35HOP.','2026-11-20 09:02:34','2026-11-20 09:05:35'),(80,75,13,'WS1001','Failed','Remote installer preparation/upload failed (step: checking folder in File Explorer): Installer folder could not be created or accessed: C:\\CPCM\\CPCM-Installers','2026-11-20 09:05:35','2026-11-20 09:08:35'),(81,75,14,'WS1002','Failed','Interrupted: server restarted before installation finished.','2026-11-20 09:08:35','2026-11-20 09:10:54'),(82,75,15,'WS1004','Failed','Interrupted: server restarted before installation finished.',NULL,'2026-11-20 09:10:54'),(83,76,13,'WS1001','Failed','WS1001 is offline or its MeshCentral agent is not connected. Please turn on the PC and try again.','2026-11-20 09:11:44','2026-11-20 09:17:44'),(84,76,14,'WS1002','Success','Installer copied to C:\\CPCM\\CPCM-Installers\\1793771953255-7z2605-x64.msi on WS1002.','2026-11-20 09:17:44','2026-11-20 09:20:44'),(85,77,15,'WS1004','Success','Installer copied to C:\\CPCM\\CPCM-Installers\\1793771953255-7z2605-x64.msi on WS1004.','2026-11-20 09:22:12','2026-11-20 09:25:12'),(86,78,13,'WS1001','Failed','WS1001 is offline or its MeshCentral agent is not connected. Please turn on the PC and try again.','2026-11-20 09:27:47','2026-11-20 09:33:47');
/*!40000 ALTER TABLE `targets_pre_renumber` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping events for database 'cpcm_db'
--

--
-- Dumping routines for database 'cpcm_db'
--
SET @@SESSION.SQL_LOG_BIN = @MYSQLDUMP_TEMP_LOG_BIN;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-11-27 15:17:37
