import type { ProductInfo } from '../types';

const USER_AGENT = 'ARRangeScanner/1.0 (product lookup; https://github.com)';

const GS1_PREFIXES: Array<[string, string]> = [
  ['000-019', 'United States / Canada'],
  ['020-029', 'Restricted circulation'],
  ['030-039', 'United States'],
  ['040-049', 'Restricted circulation'],
  ['050-059', 'Coupons'],
  ['060-139', 'United States / Canada'],
  ['300-379', 'France'],
  ['380', 'Bulgaria'],
  ['383', 'Slovenia'],
  ['385', 'Croatia'],
  ['387', 'Bosnia and Herzegovina'],
  ['400-440', 'Germany'],
  ['450-459', 'Japan'],
  ['460-469', 'Russia'],
  ['470', 'Kyrgyzstan'],
  ['471', 'Taiwan'],
  ['474', 'Estonia'],
  ['475', 'Latvia'],
  ['476', 'Azerbaijan'],
  ['477', 'Lithuania'],
  ['478', 'Uzbekistan'],
  ['479', 'Sri Lanka'],
  ['480', 'Philippines'],
  ['481', 'Belarus'],
  ['482', 'Ukraine'],
  ['484', 'Moldova'],
  ['485', 'Armenia'],
  ['486', 'Georgia'],
  ['487', 'Kazakhstan'],
  ['489', 'Hong Kong'],
  ['490-499', 'Japan'],
  ['500-509', 'United Kingdom'],
  ['520-521', 'Greece'],
  ['528', 'Lebanon'],
  ['529', 'Cyprus'],
  ['530', 'Albania'],
  ['531', 'North Macedonia'],
  ['535', 'Malta'],
  ['539', 'Ireland'],
  ['540-549', 'Belgium / Luxembourg'],
  ['560', 'Portugal'],
  ['569', 'Iceland'],
  ['570-579', 'Denmark'],
  ['590', 'Poland'],
  ['594', 'Romania'],
  ['599', 'Hungary'],
  ['600-601', 'South Africa'],
  ['603', 'Ghana'],
  ['608', 'Bahrain'],
  ['609', 'Mauritius'],
  ['611', 'Morocco'],
  ['613', 'Algeria'],
  ['616', 'Kenya'],
  ['618', 'Ivory Coast'],
  ['619', 'Tunisia'],
  ['621', 'Syria'],
  ['622', 'Egypt'],
  ['624', 'Libya'],
  ['625', 'Jordan'],
  ['626', 'Iran'],
  ['627', 'Kuwait'],
  ['628', 'Saudi Arabia'],
  ['629', 'United Arab Emirates'],
  ['640-649', 'Finland'],
  ['690-699', 'China'],
  ['700-709', 'Norway'],
  ['729', 'Israel'],
  ['730-739', 'Sweden'],
  ['740', 'Guatemala'],
  ['741', 'El Salvador'],
  ['742', 'Honduras'],
  ['743', 'Nicaragua'],
  ['744', 'Costa Rica'],
  ['745', 'Panama'],
  ['746', 'Dominican Republic'],
  ['750', 'Mexico'],
  ['754-755', 'Canada'],
  ['759', 'Venezuela'],
  ['760-769', 'Switzerland'],
  ['770-771', 'Colombia'],
  ['773', 'Uruguay'],
  ['775', 'Peru'],
  ['777', 'Bolivia'],
  ['778-779', 'Argentina'],
  ['780', 'Chile'],
  ['784', 'Paraguay'],
  ['786', 'Ecuador'],
  ['789-790', 'Brazil'],
  ['800-839', 'Italy'],
  ['840-849', 'Spain'],
  ['850', 'Cuba'],
  ['858', 'Slovakia'],
  ['859', 'Czech Republic'],
  ['860', 'Serbia'],
  ['865', 'Mongolia'],
  ['867', 'North Korea'],
  ['868-869', 'Turkey'],
  ['870-879', 'Netherlands'],
  ['880', 'South Korea'],
  ['884', 'Cambodia'],
  ['885', 'Thailand'],
  ['888', 'Singapore'],
  ['890', 'India'],
  ['893', 'Vietnam'],
  ['896', 'Pakistan'],
  ['899', 'Indonesia'],
  ['900-919', 'Austria'],
  ['930-939', 'Australia'],
  ['940-949', 'New Zealand'],
  ['955', 'Malaysia'],
  ['958', 'Macau'],
  ['977', 'Serial publications (ISSN)'],
  ['978-979', 'Books (ISBN)'],
];

const fetchJson = async (url: string, timeoutMs = 8000): Promise<any | null> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
      },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
};

const clean = (value?: string | null) => {
  const text = (value || '').toString().trim();
  return text.length ? text : undefined;
};

const gs1Country = (barcode: string): string | undefined => {
  const digits = barcode.replace(/\D/g, '');
  if (digits.length < 8) return undefined;
  const ean = digits.length === 12 ? `0${digits}` : digits;
  const prefix3 = ean.slice(0, 3);
  const prefix2 = ean.slice(0, 2);
  for (const [range, label] of GS1_PREFIXES) {
    if (range.includes('-')) {
      const [start, end] = range.split('-');
      if (prefix3 >= start && prefix3 <= end) return label;
      if (start.length === 2 && prefix2 >= start && prefix2 <= end) return label;
    } else if (prefix3 === range || prefix2 === range) {
      return label;
    }
  }
  return undefined;
};

const fromOpenFacts = (json: any, sourceName: string): ProductInfo | null => {
  const product = json?.product;
  if (!product || json?.status !== 1) return null;
  const name =
    clean(product.product_name) ||
    clean(product.product_name_en) ||
    clean(product.generic_name);
  if (!name && !product.brands) return null;
  return {
    name,
    brand: clean(product.brands),
    quantity: clean(product.quantity),
    categories: clean(product.categories),
    imageUrl: clean(product.image_front_url) || clean(product.image_url),
    ingredients: clean(product.ingredients_text) || clean(product.ingredients_text_en),
    nutritionGrade: clean(product.nutriscore_grade),
    description: clean(product.generic_name) || clean(product.generic_name_en),
    manufacturer: clean(product.manufacturing_places) || clean(product.owner),
    country: clean(product.countries),
    stores: clean(product.stores),
    barcode: clean(product.code),
    source: sourceName,
    sources: [sourceName],
  };
};

const fromUpcItemDb = (json: any): ProductInfo | null => {
  const item = json?.items?.[0];
  if (!item?.title) return null;
  return {
    name: clean(item.title),
    brand: clean(item.brand),
    description: clean(item.description),
    categories: clean(item.category),
    imageUrl: Array.isArray(item.images) ? clean(item.images[0]) : undefined,
    manufacturer: clean(item.manufacturer),
    quantity: clean(item.size) || clean(item.dimension),
    stores: Array.isArray(item.offers)
      ? item.offers
          .map((offer: any) => offer.merchant)
          .filter(Boolean)
          .slice(0, 4)
          .join(', ')
      : undefined,
    barcode: clean(item.upc) || clean(item.ean),
    source: 'UPCitemdb',
    sources: ['UPCitemdb'],
  };
};

const fromGoogleBooks = (json: any): ProductInfo | null => {
  const item = json?.items?.[0];
  const info = item?.volumeInfo;
  if (!info?.title) return null;
  return {
    name: clean(info.title),
    authors: Array.isArray(info.authors) ? info.authors.join(', ') : undefined,
    publisher: clean(info.publisher),
    description: clean(info.description),
    categories: Array.isArray(info.categories)
      ? info.categories.join(', ')
      : undefined,
    imageUrl:
      clean(info.imageLinks?.thumbnail) || clean(info.imageLinks?.smallThumbnail),
    source: 'Google Books',
    sources: ['Google Books'],
  };
};

const score = (info: ProductInfo | null) => {
  if (!info) return 0;
  return [
    info.name,
    info.brand,
    info.description,
    info.imageUrl,
    info.categories,
    info.ingredients,
    info.quantity,
    info.manufacturer,
    info.stores,
  ].filter(Boolean).length;
};

const mergeProducts = (parts: Array<ProductInfo | null>, barcode: string): ProductInfo | null => {
  const found = parts
    .filter((part): part is ProductInfo => !!part)
    .sort((a, b) => score(b) - score(a));
  if (!found.length) {
    const country = gs1Country(barcode);
    return country
      ? {
          barcode,
          country,
          source: 'GS1 prefix',
          sources: ['GS1 prefix'],
        }
      : null;
  }

  const merged: ProductInfo = { barcode, sources: [] };
  for (const part of found) {
    merged.name = merged.name || part.name;
    merged.brand = merged.brand || part.brand;
    merged.quantity = merged.quantity || part.quantity;
    merged.categories = merged.categories || part.categories;
    merged.imageUrl = merged.imageUrl || part.imageUrl;
    merged.ingredients = merged.ingredients || part.ingredients;
    merged.nutritionGrade = merged.nutritionGrade || part.nutritionGrade;
    merged.authors = merged.authors || part.authors;
    merged.publisher = merged.publisher || part.publisher;
    merged.description = merged.description || part.description;
    merged.manufacturer = merged.manufacturer || part.manufacturer;
    merged.country = merged.country || part.country;
    merged.stores = merged.stores || part.stores;
    merged.barcode = merged.barcode || part.barcode || barcode;
    if (part.source && !merged.sources?.includes(part.source)) {
      merged.sources?.push(part.source);
    }
  }
  merged.country = merged.country || gs1Country(barcode);
  merged.source = merged.sources?.join(' + ');
  return merged;
};

export const lookupProduct = async (code: string): Promise<ProductInfo | null> => {
  const barcode = (code || '').replace(/\s+/g, '');
  if (!/^\d{8,14}$/.test(barcode) && !/^\d{9}[\dX]$/i.test(barcode)) {
    return null;
  }

  const encoded = encodeURIComponent(barcode);
  const results = await Promise.all([
    fetchJson(`https://world.openfoodfacts.org/api/v2/product/${encoded}.json`).then(
      (json) => (json ? fromOpenFacts(json, 'Open Food Facts') : null),
    ),
    fetchJson(`https://world.openbeautyfacts.org/api/v2/product/${encoded}.json`).then(
      (json) => (json ? fromOpenFacts(json, 'Open Beauty Facts') : null),
    ),
    fetchJson(
      `https://world.openproductsfacts.org/api/v2/product/${encoded}.json`,
    ).then((json) => (json ? fromOpenFacts(json, 'Open Products Facts') : null)),
    fetchJson(`https://api.upcitemdb.com/prod/trial/lookup?upc=${encoded}`).then(
      (json) => (json ? fromUpcItemDb(json) : null),
    ),
    fetchJson(`https://www.googleapis.com/books/v1/volumes?q=isbn:${encoded}`).then(
      (json) => (json ? fromGoogleBooks(json) : null),
    ),
  ]);

  return mergeProducts(results, barcode);
};

export const productSearchLinks = (code: string) => {
  const q = encodeURIComponent(code);
  return [
    { label: 'Google', url: `https://www.google.com/search?q=${q}` },
    { label: 'Amazon', url: `https://www.amazon.com/s?k=${q}` },
    { label: 'eBay', url: `https://www.ebay.com/sch/i.html?_nkw=${q}` },
    {
      label: 'Open Facts',
      url: `https://world.openfoodfacts.org/product/${q}`,
    },
  ];
};
