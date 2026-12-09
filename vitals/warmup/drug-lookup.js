import dayjs from 'dayjs';

const drugName = process.argv.slice(2).join(' ').trim();

if (!drugName) {
  console.error('Usage: node warmup/drug-lookup.js <drug name>');
  process.exitCode = 1;
} else {
  try {
    await lookupDrug(drugName);
  } catch (error) {
    console.error(`Drug lookup failed: ${error.message}`);
    process.exitCode = 1;
  }
}

async function lookupDrug(name) {
  const url = new URL('https://api.fda.gov/drug/label.json');
  url.searchParams.set('search', `openfda.generic_name:${name}`);
  url.searchParams.set('limit', '3');

  const response = await fetch(url);

  if (response.status === 404) {
    console.log(`No drug labels found for "${name}".`);
    return;
  }

  if (!response.ok) {
    throw new Error(`openFDA returned HTTP ${response.status} ${response.statusText}`);
  }

  const { results = [] } = await response.json();
  const matchingResults = results.filter(({ openfda }) =>
    openfda?.generic_name?.some((genericName) =>
      new RegExp(`(^|[^a-z0-9])${escapeRegExp(name)}([^a-z0-9]|$)`, 'i').test(genericName),
    ),
  );

  if (matchingResults.length === 0) {
    console.log(`No drug labels found for "${name}".`);
    return;
  }

  matchingResults.forEach((result, index) => {
    const brandName = result.openfda?.brand_name?.[0] ?? 'Unknown brand';
    const date = formatLabelDate(result.effective_time);
    const indications = Array.isArray(result.indications_and_usage)
      ? result.indications_and_usage[0]
      : result.indications_and_usage;
    const indicationsPreview = typeof indications === 'string'
      ? indications.slice(0, 90).replace(/\s+/g, ' ')
      : 'No indications and usage information available.';

    console.log(`${index + 1}. Brand name: ${brandName} | Label date: ${date} | Indications: ${indicationsPreview}`);
  });
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formatLabelDate(effectiveTime) {
  if (typeof effectiveTime !== 'string' || !/^\d{8}$/.test(effectiveTime)) {
    return 'Unknown date';
  }

  const isoDate = `${effectiveTime.slice(0, 4)}-${effectiveTime.slice(4, 6)}-${effectiveTime.slice(6, 8)}`;
  return dayjs(isoDate).format('MMMM D, YYYY');
}
