export function resolvePosthiveConfig(rawApiKey) {
  const envPosthiveUrl = (
    process.env.POSTHIVE_API_URL ||
    process.env.POSTERSHIVE_API_URL ||
    process.env.NEXT_PUBLIC_POSTHIVE_URL ||
    ""
  ).trim();

  let posthiveBaseUrl = envPosthiveUrl;
  let apiKey = (rawApiKey || "").trim();

  if (apiKey.includes("|")) {
    const parts = apiKey.split("|");
    if (parts[0].startsWith("http")) {
      posthiveBaseUrl = parts[0].trim();
      apiKey = parts[1].trim();
    }
  } else if (apiKey.startsWith("http://") || apiKey.startsWith("https://")) {
    posthiveBaseUrl = apiKey;
  }

  let publishUrl = posthiveBaseUrl;
  if (publishUrl && !publishUrl.endsWith("/api/publish")) {
    publishUrl = publishUrl.replace(/\/+$/, "") + "/api/publish";
  }

  const scheduleUrl = publishUrl
    ? publishUrl.replace(/\/api\/publish$/, "/api/schedule")
    : "";

  return { posthiveBaseUrl, publishUrl, scheduleUrl, apiKey };
}
