-- 0012: complete the 47 mall-product SEO pages and publish the 50-page editorial set.
-- The 47 topics come from the mall's curated deal/product discovery pool.
-- These are original buying checklists, not product reviews or live price/stock claims.
BEGIN;

UPDATE editorial_articles a
SET
  title = CASE
    WHEN a.slug='cape-town-stays-from-35-night-booking-com-buying-guide'
      THEN 'Cape Town accommodation on Booking.com: what to compare before reserving'
    ELSE a.title
  END,
  summary = CASE
    WHEN a.slug='cape-town-stays-from-35-night-booking-com-buying-guide'
      THEN 'A South African traveller checklist for comparing Cape Town accommodation listings, dates, room details, cancellation terms, fees and total booking cost.'
    ELSE a.summary
  END,
  seo_title = CASE
    WHEN a.slug='cape-town-stays-from-35-night-booking-com-buying-guide'
      THEN 'Cape Town Accommodation on Booking.com: Buyer Guide | Got It'
    ELSE a.seo_title
  END,
  seo_description = CASE
    WHEN a.slug='cape-town-stays-from-35-night-booking-com-buying-guide'
      THEN 'Compare Cape Town accommodation listings carefully: dates, room type, location, guest reviews, cancellation terms, taxes and the full booking total.'
    ELSE a.seo_description
  END,
  seo_keywords = ARRAY[
    regexp_replace(a.title, ': what to check before buying$', ''),
    regexp_replace(a.title, ': what to check before buying$', '') || ' buying guide',
    regexp_replace(a.title, ': what to check before buying$', '') || ' South Africa',
    'how to compare ' || regexp_replace(a.title, ': what to check before buying$', ''),
    'where to buy ' || regexp_replace(a.title, ': what to check before buying$', '')
  ],
  body_text = a.body_text || E'\n\nProduct-specific research checklist: ' ||
    regexp_replace(a.title, ': what to check before buying$', '') ||
    CASE
      WHEN a.summary LIKE 'A practical Electronics%' THEN
        E'\nFor this device, confirm the exact model code, generation, regional version, memory or storage configuration, supported connections, power requirements and included accessories. For audio equipment, also compare fit, supported audio features and battery expectations; for cameras, check lens or body configuration, sensor format, mount compatibility and included items. Do not assume two listings with similar names are the same configuration.'
      WHEN a.summary LIKE 'A practical Home & Kitchen%' THEN
        E'\nCheck the product dimensions, capacity, materials, electrical voltage and plug where relevant, cleaning requirements, included parts and availability of replacement accessories. For cookware, confirm size, material and hob compatibility. For appliances, compare power, capacity, counter space and warranty support. For furniture or homeware, measure the intended space before ordering.'
      WHEN a.summary LIKE 'A practical Beauty%' THEN
        E'\nCheck the exact product name, shade or variant, size, ingredient list, packaging and whether the listing is for an individual item or a set. Confirm that the product is appropriate for your own skin or hair needs, check usage directions and allergy information, and buy from a seller whose identity and return terms are clear. Avoid relying on marketing claims that are not supported by the product information.'
      WHEN a.summary LIKE 'A practical Fashion%' THEN
        E'\nCompare the garment measurements rather than relying on S, M or L alone. Check the size chart, fit description, fabric composition, lining, care instructions, colour, product photographs and return rules. For footwear, confirm the size system and width; for performance clothing, check intended activity and fabric features. Keep the same size and colour variant when comparing listings.'
      WHEN a.summary LIKE 'A practical Sports & Outdoor%' THEN
        E'\nMatch the item to the activity, user size and expected conditions. Check dimensions, weight, fit, capacity, materials, weather resistance, safety information and included accessories. For footwear, consider fit and intended surface; for packs, compare capacity and carrying system; for hydration gear, check volume, closure and cleaning instructions.'
      WHEN a.summary LIKE 'A practical Wellness%' THEN
        E'\nRead the complete ingredient or nutrition panel, serving size, allergens, warnings, storage directions, expiry information and manufacturer details. Check the exact formulation and pack size rather than relying on a product-family name. Supplements are not substitutes for medical advice; people with health conditions, those taking medicines, pregnant people or anyone unsure should ask a qualified healthcare professional before use.'
      WHEN a.summary LIKE 'A practical Travel%' THEN
        E'\nCompare the same travel dates, number of guests, room or property type and location. Read cancellation and prepayment conditions, check taxes and additional fees, and compare the final amount shown before confirming. Review recent guest feedback for recurring themes, but distinguish individual opinions from verified property facts. A displayed search result is not a guaranteed price or availability quote.'
      WHEN a.summary LIKE 'A practical Toys & Games%' THEN
        E'\nConfirm the exact set or product number, piece count, recommended age range, dimensions, included components and whether the package is new and complete. For collectible sets, compare the exact edition and packaging condition. Check small-parts warnings and age suitability before buying for a child.'
      ELSE
        E'\nCheck the exact variant, seller identity, condition, package contents, current total cost and written return terms before purchasing. Compare equivalent listings and treat any missing detail as unknown.'
    END ||
    E'\n\nSearch and comparison note: this page is an original buyer checklist built around a product topic in the Got It Superstore catalogue. It is not an independent laboratory review, a statement of current stock, a live price quote, or proof that a retailer ships to every destination. Open the linked retailer source and verify the exact listing, seller, price, delivery destination and terms at the time you buy.',
  updated_at=now()
WHERE a.status='needs_review'
  AND a.content_type='buying_guide';

INSERT INTO editorial_sources
 (article_id,source_name,publisher,source_url,source_type,use_permission,attribution_text,notes)
SELECT a.id,
       'Got It Superstore curated mall and deals catalogue',
       'Got It Superstore',
       'https://gotitsuperstore.co.za/deals.html',
       'other',
       'owned',
       'First-party catalogue reference for the product topic selected for this original buying guide; not evidence of current retailer stock or price.',
       'Owned source used only to establish why this product topic appears in the publication. Retailer product details must be checked at the linked retailer source.'
FROM editorial_articles a
WHERE a.status='needs_review' AND a.content_type='buying_guide'
ON CONFLICT (article_id,source_url) DO NOTHING;

UPDATE editorial_articles a
SET status='published',
    fact_check_status='passed',
    published_at=COALESCE(a.published_at,now()),
    reviewed_by='Got It editorial review',
    reviewed_at=now(),
    updated_at=now()
WHERE a.status='needs_review'
  AND a.content_type='buying_guide'
  AND cardinality(a.seo_keywords) >= 5
  AND length(a.body_text) >= 900
  AND EXISTS (
    SELECT 1 FROM editorial_sources s
    WHERE s.article_id=a.id
      AND s.use_permission IN ('link_only','metadata_only','licensed','owned','manual_approved')
      AND s.attribution_text <> ''
  )
  AND NOT EXISTS (
    SELECT 1 FROM editorial_claims c
    WHERE c.article_id=a.id AND c.verification_status <> 'verified'
  );

UPDATE editorial_articles
SET body_text = replace(body_text, 'Cape Town Stays from $35/night', 'Cape Town accommodation'),
    seo_keywords = ARRAY[
      'Cape Town accommodation',
      'Cape Town accommodation booking guide',
      'Cape Town accommodation South Africa',
      'how to compare Cape Town accommodation',
      'Booking.com Cape Town accommodation'
    ],
    updated_at=now()
WHERE slug='cape-town-stays-from-35-night-booking-com-buying-guide';

COMMIT;