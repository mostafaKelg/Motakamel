import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const DEV_EMAIL = "dev@almotkamel.local";

export async function POST() {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json(
      { error: "Developer login is only available in development mode." },
      { status: 403 }
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SECRET_KEY;

  if (!supabaseUrl || !serviceKey) {
    return NextResponse.json(
      { error: "Missing Supabase server configuration." },
      { status: 500 }
    );
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // 1. Find or create dev user
  const { data: listData } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 200,
  });
  let devUser = listData?.users?.find((u) => u.email === DEV_EMAIL);

  if (!devUser) {
    const { data: created, error: createErr } = await admin.auth.admin.createUser(
      {
        email: DEV_EMAIL,
        email_confirm: true,
        user_metadata: {
          full_name: "مطور النظام",
          business_type: "تجارة جملة وتوزيع",
        },
      }
    );
    if (createErr || !created.user) {
      return NextResponse.json(
        { error: createErr?.message ?? "Failed to create dev user." },
        { status: 500 }
      );
    }
    devUser = created.user;
  }

  // 2. Ensure dev user is registered in platform_admins
  await admin.from("platform_admins").upsert(
    {
      user_id: devUser.id,
      email: DEV_EMAIL,
      full_name: "مطور النظام",
      is_active: true,
    },
    { onConflict: "user_id" }
  );

  // 3. Ensure dev user has a Pro-plan company for full feature preview
  const { data: proPlan } = await admin
    .from("plans")
    .select("id")
    .eq("code", "pro")
    .single();

  if (proPlan) {
    const { data: membership } = await admin
      .from("company_users")
      .select("company_id")
      .eq("user_id", devUser.id)
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();

    if (membership?.company_id) {
      await admin
        .from("companies")
        .update({ plan_id: proPlan.id, subscription_status: "active" })
        .eq("id", membership.company_id);
    } else {
      const { data: newCompany } = await admin
        .from("companies")
        .insert({
          name: "شركة المتكامل التجريبية",
          business_type: "تجارة جملة وتوزيع",
          tax_enabled: true,
          default_tax_mode: "exclusive",
          plan_id: proPlan.id,
          created_by: devUser.id,
        })
        .select("id")
        .single();

      if (newCompany) {
        await admin.from("company_users").insert({
          company_id: newCompany.id,
          user_id: devUser.id,
          full_name: "مطور النظام",
          role: "owner",
          is_active: true,
        });
        await admin.from("user_preferences").upsert(
          {
            user_id: devUser.id,
            active_company_id: newCompany.id,
          },
          { onConflict: "user_id" }
        );
      }
    }
  }

  // 4. Generate instant magic-link token for client verification
  const { data: linkData, error: linkErr } =
    await admin.auth.admin.generateLink({
      type: "magiclink",
      email: DEV_EMAIL,
    });

  if (linkErr || !linkData?.properties?.hashed_token) {
    return NextResponse.json(
      { error: linkErr?.message ?? "Failed to generate dev login link." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    token_hash: linkData.properties.hashed_token,
  });
}
