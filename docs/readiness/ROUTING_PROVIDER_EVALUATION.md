# Routing Provider Evaluation (Indian Road Environment)

| Provider | Road Coverage (India) | Turn-by-Turn & Alternatives | Live Traffic | Offline Capability | Cost & Licensing |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **OSRM (OpenStreetMap)** | Good on highways/metros; variable in rural areas | Yes (open-source) | No (static road speeds) | Full self-hosted | Free / BSD-2-Clause |
| **GraphHopper** | Good (OSM-based) | Yes (customizable vehicle profiles) | Optional paid tier | Self-hosted | Apache 2.0 (self-hosted) |
| **Google Maps / MapmyIndia** | Excellent (India-specific) | Yes | Yes (live traffic) | Limited | Commercial API pricing |

> **Note**: Road-network routing (OSRM/OSM) does not include live traffic. Clinical suitability always takes priority over shortest distance.
