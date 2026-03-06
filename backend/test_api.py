import requests
import json

url = "https://api.simpler.grants.gov/v1/opportunities/search"
headers = {"X-API-Key": "Ubb5VHXK3wsZUwJb9XTK1Dhtt"}
data = {
    "keyword": "ai",
    "pagination": {
        "page_offset": 1,
        "page_size": 10,
        "sort_by": "opportunity_id",
        "order_by": "desc"
    }
}

response = requests.post(url, headers=headers, json=data)
with open("resp.json", "w") as f:
    f.write(json.dumps(response.json(), indent=2))
print(f"Status: {response.status_code}, Saved to resp.json")
