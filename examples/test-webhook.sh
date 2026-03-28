#!/bin/bash
# Simulates a Facebook webhook call for local testing.
# Replace YOUR_PAGE_ID with your actual Facebook Page ID.

curl -X POST http://localhost:3000/webhook \
  -H "Content-Type: application/json" \
  -d '{
    "object": "page",
    "entry": [
      {
        "id": "YOUR_PAGE_ID",
        "time": 1711612800,
        "changes": [
          {
            "field": "feed",
            "value": {
              "item": "status",
              "post_id": "YOUR_PAGE_ID_123456789012345",
              "verb": "add",
              "published": 1,
              "created_time": 1711612800,
              "message": "Hello from our page! This is a test post for cross-posting. 🚀",
              "from": {
                "id": "YOUR_PAGE_ID",
                "name": "Your Page Name"
              }
            }
          }
        ]
      }
    ]
  }'
