import os
from reportlab.lib.pagesizes import letter, landscape
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.pdfgen import canvas

class NumberedCanvas(canvas.Canvas):
    def __init__(self, *args, **kwargs):
        super(NumberedCanvas, self).__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self.draw_page_number(num_pages)
            canvas.Canvas.showPage(self)
        canvas.Canvas.save(self)

    def draw_page_number(self, page_count):
        self.saveState()
        self.setFont("Helvetica", 9)
        self.setFillColor(colors.HexColor("#64748B"))
        # Header banner line
        self.setStrokeColor(colors.HexColor("#E2E8F0"))
        self.setLineWidth(0.75)
        self.line(40, letter[0] - 35, letter[1] - 40, letter[0] - 35)
        
        # Header text
        self.drawString(40, letter[0] - 30, "Saritabao (सरिताबाओ) — Scaler × Wispr Flow Hackathon Pitch Deck")
        
        # Footer line
        self.line(40, 35, letter[1] - 40, 35)
        # Footer text
        page_text = f"Slide {self._pageNumber} of {page_count}"
        self.drawRightString(letter[1] - 40, 22, page_text)
        self.drawString(40, 22, "CONFIDENTIAL & PROPRIETARY — India Runs on Voice Hackathon 2026")
        self.restoreState()

def create_pitch_deck(output_filename="Saritabao_Pitch_Deck.pdf"):
    # Landscape Letter: 11 x 8.5 inches (792 x 612 pt)
    doc = SimpleDocTemplate(
        output_filename,
        pagesize=landscape(letter),
        leftMargin=40,
        rightMargin=40,
        topMargin=48,
        bottomMargin=45
    )

    styles = getSampleStyleSheet()

    # Custom styles
    title_style = ParagraphStyle(
        'DeckTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=28,
        leading=34,
        textColor=colors.HexColor("#0F172A")
    )

    subtitle_style = ParagraphStyle(
        'DeckSubtitle',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=15,
        leading=20,
        textColor=colors.HexColor("#0284C7")
    )

    slide_heading = ParagraphStyle(
        'SlideHeading',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=20,
        leading=25,
        textColor=colors.HexColor("#0F172A"),
        spaceAfter=12
    )

    slide_subheading = ParagraphStyle(
        'SlideSubHeading',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=12,
        leading=16,
        textColor=colors.HexColor("#0369A1"),
        spaceAfter=6
    )

    body_style = ParagraphStyle(
        'DeckBody',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=10,
        leading=14.5,
        textColor=colors.HexColor("#334155")
    )

    bold_body = ParagraphStyle(
        'DeckBoldBody',
        parent=body_style,
        fontName='Helvetica-Bold',
        textColor=colors.HexColor("#0F172A")
    )

    bullet_style = ParagraphStyle(
        'DeckBullet',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9.5,
        leading=13.5,
        textColor=colors.HexColor("#334155"),
        leftIndent=12,
        firstLineIndent=-8,
        spaceAfter=4
    )

    card_header_style = ParagraphStyle(
        'CardHeader',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=11,
        leading=14,
        textColor=colors.HexColor("#0F172A")
    )

    story = []

    # ==========================================
    # SLIDE 1: COVER SLIDE
    # ==========================================
    story.append(Spacer(1, 30))
    story.append(Paragraph("Saritabao (सरिताबाओ)", title_style))
    story.append(Paragraph("The Voice-First AI Operating System for India's 13 Million Kirana Stores", subtitle_style))
    story.append(Spacer(1, 15))
    
    cover_desc = (
        "<b>Track:</b> Small Business & India Runs on Voice | <b>Platform:</b> Wispr Flow + React + FastAPI<br/>"
        "<b>Submission Date:</b> November 30, 2026 | <b>Built by:</b> DaKaufeeBoii & Team"
    )
    story.append(Paragraph(cover_desc, body_style))
    story.append(Spacer(1, 20))

    cover_box_data = [
        [
            Paragraph("<b>The Vision:</b> Make every local Indian shopkeeper manage credit (Udhaar), inventory stock, customer ledger, and WhatsApp UPI collections 100% hands-free by speaking in conversational Hinglish.", body_style)
        ],
        [
            Paragraph("<b>Core Proposition:</b> Hardware soundbox simplicity combined with smartphone ledger intelligence — zero keyboard typing required in noisy, dusty, fast-paced retail counters.", body_style)
        ]
    ]
    cover_table = Table(cover_box_data, colWidths=[710])
    cover_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor("#F0F9FF")),
        ('BOX', (0,0), (-1,-1), 1, colors.HexColor("#BAE6FD")),
        ('PADDING', (0,0), (-1,-1), 12),
        ('LINEBELOW', (0,0), (-1,0), 0.5, colors.HexColor("#E0F2FE")),
    ]))
    story.append(cover_table)
    story.append(PageBreak())

    # ==========================================
    # SLIDE 2: PROBLEM & SOLUTION
    # ==========================================
    story.append(Paragraph("1. Problem & Solution", slide_heading))
    
    col1_content = [
        Paragraph("THE PROBLEM: Friction at the Kirana Counter", slide_subheading),
        Paragraph("• <b>Speed & Environment:</b> Shopkeepers deal with weighing scales, dusty grain bags, and queues of impatient customers. They cannot stop to unlock a phone and tap on complex digital forms.", bullet_style),
        Paragraph("• <b>Language & Literacy Barrier:</b> Most existing business apps expect rigid form-filling in English or standardized Hindi. Real conversations happen in mixed colloquial dialects (e.g. <i>'Ramesh bhai ne 500 ka udhaar liya'</i>).", bullet_style),
        Paragraph("• <b>Cash Flow Bottleneck:</b> Small retailers give ₹50,000 to ₹3,00,000 in monthly unsecured informal credit (Udhaar). Manually tallying paper diaries takes 2 hours every evening and causes forgotten debts.", bullet_style),
        Paragraph("• <b>Inventory Blindspots:</b> Fast-moving essentials (Atta, Sugar, Oil) run out mid-day without prior warning, resulting in immediate lost daily revenue.", bullet_style)
    ]

    col2_content = [
        Paragraph("THE SOLUTION: Saritabao Voice Kirana Assistant", slide_subheading),
        Paragraph("• <b>Conversational Hinglish NLP:</b> Shopkeeper speaks naturally into the mic or smartphone. Our intent parser instantly extracts Customer Name, Amount, Action (Udhaar/Jama/Stock), and Notes.", bullet_style),
        Paragraph("• <b>Wispr Flow Voice Interface:</b> Ultra-low-latency voice ingestion with automatic fallback to universal local audio recognition — zero deadlocks even with weak bandwidth.", bullet_style),
        Paragraph("• <b>Paytm-Style Audio Soundbox:</b> Speaks real-time confirmation back in crisp Hindi (<i>'Ramesh ka 500 rupaye udhaar darj kiya gaya. Kul baki 1750 rupaye.'</i>) — instant psychological trust.", bullet_style),
        Paragraph("• <b>1-Click WhatsApp + UPI Collections:</b> Generates customized reminder text with dynamic UPI deep links (<code>upi://pay</code>), letting customers pay instantly from home.", bullet_style)
    ]

    prob_sol_table = Table([[col1_content, col2_content]], colWidths=[350, 350])
    prob_sol_table.setStyle(TableStyle([
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('BACKGROUND', (0,0), (0,0), colors.HexColor("#FEF2F2")),
        ('BACKGROUND', (1,0), (1,0), colors.HexColor("#F0FDF4")),
        ('BOX', (0,0), (0,0), 1, colors.HexColor("#FECACA")),
        ('BOX', (1,0), (1,0), 1, colors.HexColor("#BBF7D0")),
        ('PADDING', (0,0), (-1,-1), 12),
    ]))
    story.append(prob_sol_table)
    story.append(PageBreak())

    # ==========================================
    # SLIDE 3: TARGET AUDIENCE & MARKET SIZE (TAM / SAM / SOM)
    # ==========================================
    story.append(Paragraph("2. Who It Is For: Target Audience & Market Size", slide_heading))
    
    aud_intro = (
        "India's retail landscape is dominated not by modern supermarkets or quick-commerce warehouses, "
        "but by neighborhood mom-and-pop Kirana stores, paan shops, dairy booths, and wholesale distributors."
    )
    story.append(Paragraph(aud_intro, body_style))
    story.append(Spacer(1, 10))

    tam_data = [
        [
            Paragraph("<b>Segment</b>", bold_body),
            Paragraph("<b>Target Audience Profile</b>", bold_body),
            Paragraph("<b>Market Opportunity (TAM / SAM / SOM)</b>", bold_body),
            Paragraph("<b>Value Delivered</b>", bold_body)
        ],
        [
            Paragraph("<b>Tier 1: Neighborhood Kirana Stores</b>", card_header_style),
            Paragraph("12M+ grocery and provision stores handling daily household rations, spices, and grains.", body_style),
            Paragraph("<b>TAM:</b> 13.2 Million stores across India.<br/><b>SAM:</b> 6.5M stores with 4G/5G smartphones.", body_style),
            Paragraph("Saves 1.5 hours/day in bookkeeping; eliminates uncollected informal credit losses by 35%.", body_style)
        ],
        [
            Paragraph("<b>Tier 2: Semi-Wholesale & Mandi Traders</b>", card_header_style),
            Paragraph("Grain merchants, oil traders, and vegetable commission agents in APMC mandis.", body_style),
            Paragraph("<b>SOM (Years 1-2):</b> 250,000 tech-forward merchants across North and Western India.", body_style),
            Paragraph("Instant multi-item bulk entry (e.g., <i>'Add 50 sacks of wheat'</i>) without touching keyboards.", body_style)
        ],
        [
            Paragraph("<b>Tier 3: Specialized Small Retailers</b>", card_header_style),
            Paragraph("Hardware shops, pharmacies, electrical counters, and dairy collection centers.", body_style),
            Paragraph("Annual SaaS / micro-subscription potential of <b>$420M</b> in Tier 2/3/4 towns.", body_style),
            Paragraph("Automated customer credit alerts and audit-ready digital ledger synchronized with cloud.", body_style)
        ]
    ]

    tam_table = Table(tam_data, colWidths=[130, 200, 190, 190])
    tam_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor("#0F172A")),
        ('TEXTCOLOR', (0,0), (-1,0), colors.white),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor("#CBD5E1")),
        ('PADDING', (0,0), (-1,-1), 8),
        ('BACKGROUND', (0,1), (-1,1), colors.HexColor("#FFFFFF")),
        ('BACKGROUND', (0,2), (-1,2), colors.HexColor("#F8FAFC")),
        ('BACKGROUND', (0,3), (-1,3), colors.HexColor("#FFFFFF")),
    ]))
    story.append(tam_table)
    story.append(PageBreak())

    # ==========================================
    # SLIDE 4: ARCHITECTURE, DEPENDENCIES & RESILIENCE STRATEGY
    # ==========================================
    story.append(Paragraph("3. Technical Architecture, Dependencies & Resilience", slide_heading))
    story.append(Paragraph("A modular, fault-tolerant stack engineered specifically for real-world Indian connectivity and cost scenarios.", body_style))
    story.append(Spacer(1, 8))

    dep_data = [
        [
            Paragraph("<b>Component / Service</b>", bold_body),
            Paragraph("<b>Primary Provider</b>", bold_body),
            Paragraph("<b>Risk (Cost Spikes / Outage / Deprecation)</b>", bold_body),
            Paragraph("<b>Saritabao Mitigation & Fallback Architecture</b>", bold_body)
        ],
        [
            Paragraph("<b>Speech-to-Text (STT)</b>", card_header_style),
            Paragraph("Wispr Flow API (Cloud high-accuracy Hinglish acoustic models)", body_style),
            Paragraph("Rate limits, token exhaustion, remote server downtime, or rural network latency.", body_style),
            Paragraph("<b>Zero-Downtime Fallback:</b> Client-side Web Speech API + Server-side local Python audio recognition (16kHz PCM WAV via FFmpeg) activate seamlessly.", body_style)
        ],
        [
            Paragraph("<b>Intent Parsing & NLP</b>", card_header_style),
            Paragraph("Heuristic Rule-Based Hinglish Slot-Filler + LLM Hybrid", body_style),
            Paragraph("Cloud LLM API pricing spikes during high-concurrency festival retail days (Diwali/Eid).", body_style),
            Paragraph("<b>Deterministic Regex & Lexicon:</b> 100% of financial transactions (Udhaar, Jama, Stock) execute deterministically offline without paying per-token LLM costs.", body_style)
        ],
        [
            Paragraph("<b>Database & Persistence</b>", card_header_style),
            Paragraph("Local Embedded SQLite + Cloud Supabase PostgreSQL", body_style),
            Paragraph("Cloud provider connectivity dropouts in basement shops or rural areas.", body_style),
            Paragraph("<b>Offline-First:</b> SQLite runs on-device inside container. When network recovers, dual-write queues synchronize with Supabase in the background.", body_style)
        ],
        [
            Paragraph("<b>Soundbox & Payments</b>", card_header_style),
            Paragraph("HTML5 Web Speech Synthesis (Hindi TTS) + UPI Deep Links", body_style),
            Paragraph("Paid third-party IVR / SMS gateway costs for payment notification reminders.", body_style),
            Paragraph("<b>Zero SMS Cost:</b> Direct WhatsApp web deep links (<code>wa.me</code>) + standard NPCI UPI spec (<code>upi://pay</code>); free to use forever for the retailer.", body_style)
        ]
    ]

    dep_table = Table(dep_data, colWidths=[120, 150, 200, 240])
    dep_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor("#0F172A")),
        ('TEXTCOLOR', (0,0), (-1,0), colors.white),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor("#CBD5E1")),
        ('PADDING', (0,0), (-1,-1), 7),
        ('BACKGROUND', (0,1), (-1,1), colors.HexColor("#FFFFFF")),
        ('BACKGROUND', (0,2), (-1,2), colors.HexColor("#F8FAFC")),
        ('BACKGROUND', (0,3), (-1,3), colors.HexColor("#FFFFFF")),
        ('BACKGROUND', (0,4), (-1,4), colors.HexColor("#F8FAFC")),
    ]))
    story.append(dep_table)
    story.append(PageBreak())

    # ==========================================
    # SLIDE 5: LAUNCH PLAN & GO-TO-MARKET (GTM)
    # ==========================================
    story.append(Paragraph("4. Go-To-Market (GTM) & Growth Plan", slide_heading))
    story.append(Paragraph("A hyper-local, distribution-centric rollout designed to win trust where traditional fintech apps struggle.", body_style))
    story.append(Spacer(1, 10))

    gtm_cards = [
        [
            Paragraph("<b>Phase 1: Hyper-Local Pilot (Months 1 - 3)</b>", card_header_style),
            Paragraph("<b>Phase 2: FMCG Distributor Flywheel (Months 4 - 8)</b>", card_header_style),
            Paragraph("<b>Phase 3: National Scale & Monetization (Months 9 - 18)</b>", card_header_style)
        ],
        [
            Paragraph(
                "• Onboard 200 high-volume Kirana stores in wholesale trade hubs (Khari Baoli, Delhi & APMC Vashi, Mumbai).<br/>"
                "• Conduct physical shadow studies with shopkeepers to optimize regional Hinglish voice lexicons.<br/>"
                "• Metric: Daily Active Usage (DAU) > 15 voice interactions per store.",
                body_style
            ),
            Paragraph(
                "• Partner with FMCG wholesale distributors (HUL, ITC, Parle dealers). Distributors gift Saritabao to top retailers to get accurate stock reorder notifications.<br/>"
                "• Community WhatsApp loops: Every customer payment reminder carries a subtle powered-by badge, organically spreading store-to-store.",
                body_style
            ),
            Paragraph(
                "• Expand to 50,000 stores across 25 tier-2/3 cities.<br/>"
                "• Introduce freemium tier (Unlimited ledger free; Pro tier ₹199/month for multi-device sync, accountant GST export, and smart stock forecasting).<br/>"
                "• Future: Embedded working capital credit with partner NBFCs based on voice-verified transaction volume.",
                body_style
            )
        ]
    ]

    gtm_table = Table(gtm_cards, colWidths=[230, 240, 240])
    gtm_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor("#E0F2FE")),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('BOX', (0,0), (0,1), 1, colors.HexColor("#38BDF8")),
        ('BOX', (1,0), (1,1), 1, colors.HexColor("#38BDF8")),
        ('BOX', (2,0), (2,1), 1, colors.HexColor("#38BDF8")),
        ('PADDING', (0,0), (-1,-1), 10),
        ('BACKGROUND', (0,1), (-1,1), colors.HexColor("#FFFFFF")),
    ]))
    story.append(gtm_table)
    story.append(Spacer(1, 15))

    # Hackathon Prototype Summary Box
    summary_box = [
        [
            Paragraph("<b>Status for Prototype Evaluation:</b><br/>"
                      "✓ <b>Public GitHub Repository:</b> Tested with Docker Compose single-command boot.<br/>"
                      "✓ <b>Port 3000 Open:</b> Full React SPA + FastAPI backend pre-bundled into a single unified container.<br/>"
                      "✓ <b>Zero Secret Keys Required:</b> Runs immediately out of the box with offline database and universal voice fallback.<br/>"
                      "✓ <b>Production Code Volume:</b> Over 1,700 lines of custom React, FastAPI, SQL, and NLP logic built specifically for this hackathon.",
                      body_style)
        ]
    ]
    summary_table = Table(summary_box, colWidths=[710])
    summary_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor("#F1F5F9")),
        ('BOX', (0,0), (-1,-1), 1, colors.HexColor("#94A3B8")),
        ('PADDING', (0,0), (-1,-1), 10),
    ]))
    story.append(summary_table)

    # Build PDF
    doc.build(story, canvasmaker=NumberedCanvas)
    print(f"Pitch Deck generated successfully at: {output_filename}")

if __name__ == "__main__":
    create_pitch_deck()
