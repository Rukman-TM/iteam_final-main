import { supabase } from "@/integrations/supabase/client";

/**
 * Extract file path from a storage URL or return the path if it's already a path
 * @param urlOrPath - Either a full storage URL or a file path
 * @returns The file path without bucket prefix
 */
export function extractFilePath(urlOrPath: string): string {
  // If it's already a path (e.g., "userId/uuid.ext"), return as is
  if (!urlOrPath.includes("http://") && !urlOrPath.includes("https://")) {
    return urlOrPath;
  }

  // Extract path from full URL
  try {
    const url = new URL(urlOrPath);
    // Remove leading slash from pathname
    const path = url.pathname.replace(/^\/storage\/v1\/object\/public\/payment_slips\//, "");
    // Handle signed URLs or other formats
    if (path.includes("payment_slips/")) {
      return path.split("payment_slips/")[1];
    }
    // If pathname already contains user ID pattern, use it
    if (url.pathname.match(/\/[a-f0-9-]+\/[a-f0-9-]+\.[a-z0-9]+/)) {
      const match = url.pathname.match(/\/([a-f0-9-]+\/[a-f0-9-]+\.[a-z0-9]+)/);
      return match ? match[1] : urlOrPath;
    }
    // Fallback: try to extract from any storage URL format
    const pathParts = url.pathname.split("/");
    const bucketIndex = pathParts.findIndex(part => part === "payment_slips");
    if (bucketIndex >= 0 && bucketIndex < pathParts.length - 1) {
      return pathParts.slice(bucketIndex + 1).join("/");
    }
    // Last resort: return as is if we can't parse it
    return urlOrPath;
  } catch (error) {
    // If URL parsing fails, assume it's already a path
    return urlOrPath;
  }
}

/**
 * Generate a signed URL for viewing a payment slip
 * @param urlOrPath - Either a full storage URL or a file path
 * @param expiresIn - Expiration time in seconds (default: 3600 = 1 hour)
 * @returns Signed URL string or null if error
 */
export async function getPaymentSlipSignedUrl(
  urlOrPath: string,
  expiresIn: number = 3600
): Promise<string | null> {
  try {
    if (!urlOrPath) {
      console.error("PaymentSlipHelper: No URL or path provided");
      return null;
    }

    // Extract the file path
    const filePath = extractFilePath(urlOrPath);
    
    if (!filePath) {
      console.error("PaymentSlipHelper: Could not extract file path from:", urlOrPath);
      return null;
    }

    // Generate signed URL for private bucket
    const { data, error } = await supabase.storage
      .from("payment_slips")
      .createSignedUrl(filePath, expiresIn);

    if (error) {
      console.error("PaymentSlipHelper: Error creating signed URL:", error);
      // If signed URL fails and we have a full URL, try to return it as fallback
      if (urlOrPath.includes("http://") || urlOrPath.includes("https://")) {
        return urlOrPath;
      }
      return null;
    }

    return data?.signedUrl || null;
  } catch (error) {
    console.error("PaymentSlipHelper: Exception generating signed URL:", error);
    // Fallback to original URL if it's a full URL
    if (urlOrPath.includes("http://") || urlOrPath.includes("https://")) {
      return urlOrPath;
    }
    return null;
  }
}

/**
 * Generate multiple signed URLs at once
 * @param urlOrPaths - Array of URLs or paths
 * @param expiresIn - Expiration time in seconds (default: 3600)
 * @returns Map of original URL/path to signed URL
 */
export async function getPaymentSlipSignedUrls(
  urlOrPaths: string[],
  expiresIn: number = 3600
): Promise<Map<string, string>> {
  const results = new Map<string, string>();
  
  await Promise.all(
    urlOrPaths.map(async (urlOrPath) => {
      const signedUrl = await getPaymentSlipSignedUrl(urlOrPath, expiresIn);
      if (signedUrl) {
        results.set(urlOrPath, signedUrl);
      }
    })
  );

  return results;
}

