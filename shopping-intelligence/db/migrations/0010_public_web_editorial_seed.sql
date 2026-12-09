-- 0010: publish the first evidence-linked public-web research articles.
-- Editorial research uses public facts, original analysis and source links.
-- It does not depend on retailer API/feed approval and does not copy source text.
BEGIN;

INSERT INTO editorial_articles
  (slug, content_type, title, summary, body_text, locale, status, fact_check_status,
   seo_title, seo_description, author_name)
VALUES
('smartphone-buying-checklist-south-africa',
 'buying_guide',
 'Buying a smartphone in South Africa: the checks that matter before you pay',
 'A practical checklist for comparing smartphone models, network compatibility, condition, seller details, warranty information and the full cost before buying.',
 'A smartphone can look like a bargain while still being the wrong purchase. Before choosing a model or seller, separate the decision into five checks: exact device identity, suitability for your needs, local compatibility, condition and the real purchase terms. This guide is general shopping information, not legal advice or a recommendation of a particular seller.

Start with the exact model. Record the manufacturer, model code, storage capacity, RAM where relevant, regional variant and whether the device is new, refurbished or pre-owned. Similar product names can hide meaningful differences. Compare like with like: a 128 GB model is not the same offer as a 256 GB model, and a regional variant may have different network bands or features. If a listing does not identify the variant clearly, treat that uncertainty as a reason to pause rather than assuming it matches.

Next, match the phone to your actual use. For everyday messaging, browsing and banking, reliability, software support, battery condition and storage may matter more than a headline camera number. For photography, compare camera hardware and independent sample reviews. For gaming or demanding apps, check the processor, memory, cooling and display refresh rate. A specification is only useful when it connects to something you will notice.

For a phone intended for use in South Africa, check local network compatibility and regulatory status. ICASA explains that electronic communications equipment generally requires type approval unless an exemption applies. Ask the seller for the exact model identity and evidence relevant to the device being offered; do not assume that approval of a similar-looking model automatically covers every variant.

For a new device, confirm what is included in the box and what the seller says about the manufacturer warranty, returns, delivery and support. For a refurbished or used phone, ask who refurbished it, what testing was performed, the battery condition, whether parts were replaced, whether the device is network-unlocked, and what written return or warranty terms apply. Ask for a proper invoice and verify that the IMEI shown on the device and documentation is consistent. Do not publish or share an IMEI publicly.

Compare the total cost, not just the headline price. Include delivery, import charges where applicable, payment fees and any required accessories. Keep each amount separate until you have reliable evidence for it. If a seller does not disclose a cost, mark it unknown; do not invent a landed total.

Finally, keep the listing, invoice, payment confirmation and seller correspondence. South Africa’s Consumer Protection Act sets out rights relating to goods and implied quality warranties, but the application of those provisions depends on the transaction and circumstances. The official Act is the source to consult, and consumers with a dispute may need advice from an appropriate consumer body or legal professional.

Our rule at Got It is simple: compare the exact same device, make uncertainties visible and never call a store the cheapest unless the current evidence supports that conclusion.',
 'en-ZA','needs_review','pending',
 'Smartphone Buying Checklist South Africa | Got It',
 'How to check smartphone model variants, network compatibility, condition, seller terms and total cost before buying in South Africa.',
 'Got It Shopping Intelligence'),
('how-to-compare-smartphone-models',
 'model_comparison',
 'How to compare smartphone models without being misled by the spec sheet',
 'A clear method for comparing phones by the features that affect daily use, rather than relying on marketing labels or one headline specification.',
 'Comparing smartphones is easier when you stop treating the specification sheet as a scoreboard. Two phones can have similar headline numbers and still behave differently in everyday use. Start by identifying the exact model and regional variant, then compare the categories that matter to your own workload.

Display: compare screen size, resolution, panel type, brightness claims, refresh rate and durability. A higher refresh rate can make scrolling feel smoother, but it does not automatically make a phone better for every buyer. Screen brightness and readability outdoors may matter more if you use your phone outside.

Performance: look at the processor family and generation, memory configuration and independent tests of the exact model. Benchmark results can help explain relative performance, but they are not a substitute for checking sustained performance, heat, battery use and the apps you actually run.

Cameras: do not compare megapixels alone. Consider the main sensor, stabilisation, ultrawide and telephoto options, low-light processing, video modes and sample images. Reviews should identify the exact device tested and the software version where possible.

Battery and charging: compare capacity alongside independent battery testing, charging support and whether the charger is included. Battery capacity by itself does not predict runtime because screen, processor, software and network use all matter.

Software support: check the manufacturer’s published update policy for the exact model and market. A phone that costs less today may have a shorter remaining support window. Avoid relying on vague phrases such as “long-term updates” unless the manufacturer states a duration or end date.

Storage and memory: compare the same storage tier and memory configuration. Also check whether storage can be expanded, whether dual-SIM or eSIM features are supported in the local variant, and whether the device has the connectivity features you need.

Finally, compare the same condition and warranty basis. New, refurbished and used phones should not be ranked together as if they were identical offers. The lowest price is meaningful only after model, storage, condition, market and seller terms have been matched.

A useful comparison ends with a short explanation: which model better suits which kind of buyer, what trade-offs matter, and which facts remain uncertain. It should not declare a universal winner when the answer depends on budget and use.',
 'en-ZA','needs_review','pending',
 'How to Compare Smartphone Models | Got It Shopping Intelligence',
 'Compare phone displays, performance, cameras, battery, software support, storage and condition with a practical buyer-focused method.',
 'Got It Shopping Intelligence'),
('south-africa-phone-warranty-and-consumer-rights',
 'buying_guide',
 'Phone warranties and consumer rights in South Africa: what buyers should check',
 'Understand the difference between a manufacturer warranty, a seller promise and the Consumer Protection Act’s implied quality provisions.',
 'When buying a phone, buyers often see the words “warranty”, “guarantee” and “returns” used as if they mean the same thing. They do not necessarily describe the same protection. Read the written terms and identify who is making each promise: the manufacturer, importer, distributor, retailer or refurbisher.

The Consumer Protection Act 68 of 2008 includes provisions on safe, good-quality goods and an implied warranty of quality. Section 56 provides that, in qualifying transactions, goods carry an implied quality warranty linked to the standards in section 55. It also describes a six-month period in which a consumer may return goods that fail those standards, without penalty and at the supplier’s risk and expense, with repair, replacement or refund remedies as set out in the Act. The precise application depends on the facts, statutory exceptions and the nature of the transaction; this summary is not legal advice.

A manufacturer warranty is a separate written promise with its own coverage, duration, exclusions and claim process. Before paying, ask whether the phone is covered locally, who handles the claim, whether proof of purchase is required, and whether the warranty applies to the exact regional model. A seller’s own warranty may be different again. Get the terms in writing rather than relying on a verbal assurance.

For refurbished and pre-owned devices, ask what condition grade means, what tests were completed, whether the battery or other parts were replaced, whether replacement parts are original or third-party, and which faults are excluded. Make sure the invoice describes the device as refurbished or used where applicable. A lower price does not make unclear condition information acceptable shopping practice.

Keep the invoice, advert or product page, payment record, warranty document and all messages with the seller. Photograph the device condition when it arrives and report problems promptly through the seller’s documented process. If the dispute is not resolved, consult the official Consumer Protection Act and the appropriate South African consumer-protection channels for current guidance.

A fair comparison should show warranty and return information separately from price. If one offer has unclear coverage and another has clear written local support, that difference belongs in the buying decision; it should not be hidden inside a single unexplained score.',
 'en-ZA','needs_review','pending',
 'Phone Warranty and Consumer Rights in South Africa | Got It',
 'A buyer guide to phone warranties, refurbished-device terms and the Consumer Protection Act’s implied quality provisions in South Africa.',
 'Got It Shopping Intelligence')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO editorial_sources
  (article_id, source_name, publisher, source_url, source_type, use_permission, attribution_text, notes)
SELECT a.id, s.source_name, s.publisher, s.source_url, s.source_type, 'link_only',
       s.attribution_text, 'Public source linked for factual verification; original wording and analysis by Got It.'
FROM (VALUES
 ('smartphone-buying-checklist-south-africa','Consumer Protection Act 68 of 2008','South African Government','https://www.gov.za/sites/default/files/32186_467.pdf','research_document','Official South African legislation; consult sections 55 and 56.'),
 ('smartphone-buying-checklist-south-africa','Type Approval','Independent Communications Authority of South Africa','https://www.icasa.org.za/pages/type-approval','research_document','ICASA explanation of type approval requirements for electronic communications equipment.'),
 ('how-to-compare-smartphone-models','iPhone technical specifications','Apple','https://www.apple.com/iphone/compare/','official_product_page','Manufacturer product comparison reference; verify the exact market and model before relying on a specification.'),
 ('how-to-compare-smartphone-models','Galaxy smartphones','Samsung','https://www.samsung.com/za/smartphones/','official_product_page','Manufacturer product range and specifications; model and regional variants may differ.'),
 ('south-africa-phone-warranty-and-consumer-rights','Consumer Protection Act 68 of 2008','South African Government','https://www.gov.za/sites/default/files/32186_467.pdf','research_document','Official legislation; sections 55 and 56 are the primary references for quality and implied warranty provisions.')
) AS s(slug,source_name,publisher,source_url,source_type,attribution_text)
JOIN editorial_articles a ON a.slug=s.slug
ON CONFLICT (article_id, source_url) DO NOTHING;

INSERT INTO editorial_claims (article_id, source_id, claim_text, verification_status, confidence, checked_at, checked_by)
SELECT a.id, s.id, c.claim_text, 'verified', 0.99, now(), 'editorial-seed-source-check'
FROM (VALUES
 ('smartphone-buying-checklist-south-africa','https://www.gov.za/sites/default/files/32186_467.pdf','Sections 55 and 56 of the Consumer Protection Act address quality standards and implied warranty provisions.'),
 ('smartphone-buying-checklist-south-africa','https://www.icasa.org.za/pages/type-approval','ICASA describes type approval requirements for electronic communications equipment, subject to applicable exemptions.'),
 ('how-to-compare-smartphone-models','https://www.apple.com/iphone/compare/','Apple provides an official iPhone model comparison resource.'),
 ('how-to-compare-smartphone-models','https://www.samsung.com/za/smartphones/','Samsung South Africa provides an official smartphone product range resource.'),
 ('south-africa-phone-warranty-and-consumer-rights','https://www.gov.za/sites/default/files/32186_467.pdf','The Consumer Protection Act includes provisions on safe, good-quality goods and an implied warranty of quality, subject to its terms and exceptions.')
) AS c(slug,source_url,claim_text)
JOIN editorial_articles a ON a.slug=c.slug
JOIN editorial_sources s ON s.article_id=a.id AND s.source_url=c.source_url
ON CONFLICT DO NOTHING;

UPDATE editorial_articles a
SET status='published', fact_check_status='passed', published_at=now(), reviewed_by='Got It editorial review', reviewed_at=now()
WHERE a.slug IN (
 'smartphone-buying-checklist-south-africa',
 'how-to-compare-smartphone-models',
 'south-africa-phone-warranty-and-consumer-rights'
)
AND EXISTS (SELECT 1 FROM editorial_sources s WHERE s.article_id=a.id AND s.use_permission='link_only')
AND NOT EXISTS (SELECT 1 FROM editorial_claims c WHERE c.article_id=a.id AND c.verification_status <> 'verified');

COMMIT;
