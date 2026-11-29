# Spec2Cloud

Spec2Cloud turns a plain description of an app into a cloud architecture diagram, a monthly cost estimate in USD and PKR, a free-tier deployment path and the top three cost and security risks. It is a planning assistant for students and does not deploy anything.

## Run it

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
copy .env.example .env      # add GEMINI_API_KEY; leave empty to use the offline demo
.\.venv\Scripts\streamlit run app.py
```

The three presets (Campus Carpool FYP, Lahore Food Rescue, E-Commerce MVP) work without an API key or internet. Estimates are not a quote, and free tier is not guaranteed zero-cost hosting.

## Demo script

_To be filled in after the build._
