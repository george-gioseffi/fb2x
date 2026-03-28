#!/bin/bash
# Manually triggers processing of a specific Facebook post via admin endpoint.
# Replace YOUR_PAGE_ID_YOUR_POST_ID with the actual post ID.
#
# If ADMIN_API_KEY is set, add: -H "X-Admin-Key: your_key_here"

curl -X POST http://localhost:3000/admin/process \
  -H "Content-Type: application/json" \
  -d '{"postId": "YOUR_PAGE_ID_YOUR_POST_ID"}'
