import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
export async function server() {
  const jar = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => jar.getAll(),
        setAll(values) {
          for (const v of values) jar.set(v.name, v.value, v.options);
        },
      },
    },
  );
}
