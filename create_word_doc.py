"""
Generates ETIS_Architecture_Diagrams.doc and ETIS_Architecture_Diagrams.html
Contains both white-theme diagrams embedded with detailed documentation.
"""
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent

svg1_path = BASE_DIR / "diagram1_layered_architecture.svg"
svg2_path = BASE_DIR / "diagram2_singleton_factory.svg"

svg1_content = svg1_path.read_text(encoding="utf-8")
svg2_content = svg2_path.read_text(encoding="utf-8")

# Strip XML declaration if present
if svg1_content.startswith("<?xml"):
    svg1_content = svg1_content.split("?>", 1)[1]
if svg2_content.startswith("<?xml"):
    svg2_content = svg2_content.split("?>", 1)[1]

doc_content = f"""<html xmlns:o='urn:schemas-microsoft-com:office:office'
      xmlns:w='urn:schemas-microsoft-com:office:word'
      xmlns='http://www.w3.org/TR/REC-html40'>
<head>
  <meta charset="utf-8">
  <title>ETIS — System Architecture & Design Patterns</title>
  <!--[if gte mso 9]>
  <xml>
    <w:WordDocument>
      <w:View>Print</w:View>
      <w:Zoom>100</w:Zoom>
      <w:DoNotOptimizeForBrowser/>
    </w:WordDocument>
  </xml>
  <![endif]-->
  <style>
    @page Section1 {{
      size: 8.5in 11.0in;
      margin: 0.75in 0.75in 0.75in 0.75in;
      mso-header-margin: 0.5in;
      mso-footer-margin: 0.5in;
    }}
    div.Section1 {{
      page: Section1;
    }}
    body {{
      font-family: 'Segoe UI', Calibri, Arial, sans-serif;
      font-size: 11pt;
      color: #1e293b;
      background-color: #ffffff;
      line-height: 1.5;
      margin: 0;
      padding: 20px;
    }}
    h1 {{
      font-size: 20pt;
      color: #0f172a;
      border-bottom: 2px solid #174b3d;
      padding-bottom: 6px;
      margin-top: 10px;
      margin-bottom: 4px;
    }}
    .subtitle {{
      font-size: 11pt;
      color: #64748b;
      margin-bottom: 25px;
    }}
    h2 {{
      font-size: 14pt;
      color: #174b3d;
      margin-top: 25px;
      margin-bottom: 10px;
      border-bottom: 1px solid #cbd5e1;
      padding-bottom: 4px;
    }}
    p {{
      margin: 6px 0 12px 0;
      text-align: justify;
    }}
    .diagram-container {{
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 15px;
      margin: 15px 0 20px 0;
      text-align: center;
      box-shadow: 0 2px 8px rgba(0,0,0,0.05);
    }}
    .diagram-container svg {{
      max-width: 100%;
      height: auto;
    }}
    table {{
      width: 100%;
      border-collapse: collapse;
      margin: 15px 0;
      font-size: 10pt;
    }}
    th, td {{
      border: 1px solid #cbd5e1;
      padding: 8px 12px;
      text-align: left;
    }}
    th {{
      background-color: #f1f5f9;
      color: #0f172a;
      font-weight: bold;
    }}
    tr:nth-child(even) {{
      background-color: #f8fafc;
    }}
    .highlight-box {{
      background-color: #f0fdf4;
      border-left: 4px solid #16a34a;
      padding: 10px 15px;
      margin: 12px 0;
      font-size: 10.5pt;
    }}
    .page-break {{
      page-break-before: always;
    }}
    @media print {{
      .no-print {{
        display: none;
      }}
    }}
  </style>
</head>
<body>
<div class="Section1">

  <div class="no-print" style="background:#e0f2fe; border:1px solid #38bdf8; border-radius:6px; padding:10px 15px; margin-bottom:20px; font-size:12px; color:#0369a1; display:flex; justify-content:space-between; align-items:center;">
    <span>📄 <b>ETIS Architecture Document:</b> This file can be opened directly in <b>Microsoft Word</b> (double-click the <code>.doc</code> file) or saved as a <b>PDF</b> (press <code>Ctrl + P</code> in your browser).</span>
    <button onclick="window.print()" style="background:#0284c7; color:white; border:none; padding:6px 14px; border-radius:4px; font-weight:bold; cursor:pointer;">Print to PDF</button>
  </div>

  <h1>Examination Timetable &amp; Seating Information System (ETIS)</h1>
  <div class="subtitle">System Architecture &amp; Design Pattern Specification Document · Department of Software Engineering</div>

  <!-- SECTION 1 -->
  <h2>1. Pattern 1: Layered Architecture Pattern</h2>
  <p>
    The ETIS system implements a strict <b>3-Tier Layered Architecture</b>. This architectural pattern separates system responsibilities into three distinct layers, ensuring that changes to the User Interface do not compromise business logic or data integrity.
  </p>

  <div class="diagram-container">
    {svg1_content}
  </div>

  <table>
    <thead>
      <tr>
        <th style="width: 25%;">Layer</th>
        <th style="width: 35%;">Component Files</th>
        <th style="width: 40%;">Primary Responsibility</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><b>1. Presentation Layer (UI)</b></td>
        <td><code>dashboard.tsx</code>, <code>datesheet.tsx</code>, <code>hall.tsx</code>, <code>Signup.tsx</code></td>
        <td>Renders interactive forms, seating matrices, live status bars, and submits sanitized requests via REST API.</td>
      </tr>
      <tr>
        <td><b>2. Application / Business Layer</b></td>
        <td><code>main.py</code>, <code>datesheet.py</code>, <code>hall.py</code> (FastAPI)</td>
        <td>Implements scheduling clash-prevention, student roll regex validation, password hashing, and duty allocation algorithms.</td>
      </tr>
      <tr>
        <td><b>3. Data Persistence Layer</b></td>
        <td><code>etis.db</code> (SQLite Relational Database)</td>
        <td>Maintains persistent relational records for 41+ courses, 7 exam halls, 56 faculty members, and registered student accounts.</td>
      </tr>
    </tbody>
  </table>

  <div class="page-break"></div>

  <!-- SECTION 2 -->
  <h2>2. Pattern 2: Singleton &amp; Factory Method Patterns</h2>
  <p>
    For resource and state management, ETIS implements the <b>Singleton Pattern</b> combined with the <b>Factory Method Pattern</b>:
  </p>
  <ul>
    <li><b>Singleton Pattern:</b> Guarantees that there is only <i>one central SQLite database file (<code>etis.db</code>)</i> and <i>one running FastAPI application instance (<code>app</code>)</i>. This prevents race conditions and ensures that changes made in the Date Sheet module or Faculty Roster are instantly visible across all halls.</li>
    <li><b>Factory Method Pattern:</b> Database connection routines like <code>get_database()</code> and <code>@contextmanager db()</code> encapsulate connection construction, configure SQLite row mapping, and ensure safe connection closing.</li>
  </ul>

  <div class="diagram-container">
    {svg2_content}
  </div>

  <div class="highlight-box">
    <b>Key Takeaway for Exam / Viva Evaluation:</b><br/>
    • <b>System Architectural Pattern:</b> Layered Architecture (Presentation ➔ Business ➔ Data).<br/>
    • <b>Creational Design Patterns:</b> <b>Singleton Pattern</b> (Single Shared SQLite Database &amp; FastAPI Application) and <b>Factory Method</b> (Connection instantiation via <code>get_database()</code>).<br/>
    • <b>Behavioral Design Pattern:</b> <b>Strategy Pattern</b> (Anti-cheating interleaved seating algorithm vs sequential allocation).
  </div>

</div>
</body>
</html>
"""

# Write Word Document (.doc format - opens natively in Microsoft Word)
doc_path = BASE_DIR / "ETIS_Architecture_Diagrams.doc"
doc_path.write_text(doc_content, encoding="utf-8")

# Write HTML Document (opens in any browser, 1-click Ctrl+P to PDF)
html_path = BASE_DIR / "ETIS_Architecture_Diagrams.html"
html_path.write_text(doc_content, encoding="utf-8")

print(f"Generated Word file: {doc_path}")
print(f"Generated HTML/PDF file: {html_path}")
