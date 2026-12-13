# ملاحظات: ترحيل 011 طُبّق مبكراً

## القرار: لا تراجع، نكمل

التنفيذ المبكر لا يضر؛ هو نفس الخطوة 2 من خطة `next-step-a3-plans-trial.md`. لم تُحذف أي بيانات. الآثار:

1. `free` معطلة، `growth` = «الأساسية» 199/1990، `pro` = «المتقدمة» 399/3990.
2. الشركات التي كانت على `free` انتقلت إلى `growth` بتجربة 15 يوماً.
3. 16 trigger باسم `trg_subscription_guard` للقراءة فقط بعد الانتهاء.
4. `create_company_onboarding` تمنح تجربة 15 يوماً.

لا تنفّذ سكربت التراجع `supabase/rollbacks/011_plans_and_trial_rollback.sql`. هو يعيد 299/699 وهو عكس قراراتك. أبقِه خارج `supabase/migrations/` ولا تُشغّله إلا لو غيّرت القرار.

## تحقق (SQL Editor)

```sql
SELECT code, name_ar, price_monthly, price_yearly, is_active FROM plans ORDER BY price_monthly;

SELECT c.name, c.subscription_status, c.subscription_ends_at, p.code AS plan
FROM companies c JOIN plans p ON p.id = c.plan_id;

SELECT count(*) FROM pg_trigger WHERE tgname = 'trg_subscription_guard';  -- المتوقع 16
```

من الواجهة:
1. من شركة المطور: احفظ سند نقدية أو أضف صنفاً (يجب أن ينجح).
2. أنشئ حساباً جديداً: يجب أن يكتمل الـ onboarding ويفتح لوحة التحكم، وفيها المخزن الرئيسي والخزينة الرئيسية.

## شركتك الحقيقية

شركة «الغرباوي» أصبحت `trialing` حتى 2026-12-28، وبعدها تتحول للقراءة فقط. إن كانت شركتك الفعلية وتريدها دائمة بلا قيود (أنت مالك المنصة):

```sql
UPDATE companies
SET plan_id = (SELECT id FROM plans WHERE code = 'pro'),
    subscription_status = 'active',
    subscription_ends_at = NULL
WHERE name = 'الغرباوي';
```
أو أبقِها تجريبية لاختبار الانتهاء الحقيقي بعد 15 يوماً.

## الترقيم

- `011_plans_and_trial.sql` = الباقات والتجربة (مطبّق).
- أي ذكر لـ `011_multi_units.sql` في الوثائق **ملغى**. الوحدات ستكون جزءاً من `012_invoice_engine_v2.sql` لأنها تغيّر `save_invoice_rpc` نفسها.
- بعد التأكد من سلامة كل شيء يمكن حذف سكيما النسخة الاحتياطية: `DROP SCHEMA backups_011 CASCADE;`

## المتبقي لإتمام الخطوة

تم تنفيذ T7 وT8 وP1–P4 و`010e` في 2026-12-13. راجع قسم «حالة التنفيذ» في `next-step-a3-plans-trial.md`.
