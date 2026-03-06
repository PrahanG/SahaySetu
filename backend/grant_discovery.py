import requests
from typing import List, Dict

GRANTS_GOV_API = "https://api.grants.gov/v1/api/search2"

def fetch_grants(keyword: str = "", sector: str = "", location: str = "") -> List[Dict]:
    """
    Fetch grants from Grants.gov API and normalize them.
    """

    payload = {
        "keyword": keyword,
        "oppStatuses": ["posted"],
        "rows": 10
    }

    try:
        response = requests.post(GRANTS_GOV_API, json=payload)
        data = response.json()

        grants = []

        for grant in data.get("oppHits", []):
            g = grant["opportunity"]

            grants.append({
                "title": g.get("title"),
                "organization": g.get("agencyName"),
                "description": g.get("description"),
                "funding_amount": g.get("awardCeiling"),
                "deadline": g.get("closeDate"),
                "location": location if location else "Global",
                "sector": sector if sector else "General",
                "eligibility": g.get("eligibleApplicants"),
                "application_url": f"https://www.grants.gov/web/grants/view-opportunity.html?oppId={g.get('opportunityId')}",
                "source": "grants.gov"
            })

        return grants

    except Exception as e:
        print("Grant API Error:", e)
        return []