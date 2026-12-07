#!/usr/bin/env python3
"""Stream stdin to s3://BUCKET/KEY using the instance role. Usage: lbf-s3-put BUCKET KEY REGION"""
import sys

import boto3

bucket, key, region = sys.argv[1:4]
boto3.client("s3", region_name=region).upload_fileobj(sys.stdin.buffer, bucket, key)
