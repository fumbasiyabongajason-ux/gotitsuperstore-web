-- 0013: add intent-led search metadata to the three original South African smartphone explainers.
BEGIN;
UPDATE editorial_articles
SET seo_keywords=ARRAY['smartphone buying guide South Africa','how to choose a smartphone','smartphone model and storage comparison','phone network compatibility South Africa','smartphone warranty checklist']
WHERE slug='smartphone-buying-checklist-south-africa';
UPDATE editorial_articles
SET seo_keywords=ARRAY['smartphone comparison guide','compare smartphone specifications','phone camera battery and performance comparison','smartphone software update support','how to compare mobile phones']
WHERE slug='how-to-compare-smartphone-models';
UPDATE editorial_articles
SET seo_keywords=ARRAY['cell phone warranty South Africa','Consumer Protection Act phone warranty','smartphone returns South Africa','refurbished phone warranty checklist','consumer rights when buying a phone']
WHERE slug='south-africa-phone-warranty-and-consumer-rights';
COMMIT;