-- ApexScale AI — Glow Studio Demo Seed Data
-- Run after 001_initial_schema.sql in Supabase SQL Editor.

insert into public.profiles (id, email, full_name, phone, role, preferred_language)
values (
  '11111111-1111-4111-8111-111111111111',
  'owner@glowstudio.in',
  'Priya Narayanan',
  '+91 98401 55210',
  'owner',
  'en'
) on conflict (email) do nothing;

insert into public.businesses (
  id, owner_id, name, category, description, address, phone, email, timezone, currency, preferred_language, onboarding_completed, ai_receptionist_name, ai_greeting
) values (
  '22222222-2222-4222-8222-222222222222',
  '11111111-1111-4111-8111-111111111111',
  'Glow Studio',
  'salon',
  'Modern hair, skin, and bridal beauty studio in Indiranagar, Chennai specializing in precision cuts, botanical hair spa, and Tamil bridal makeovers.',
  '42 Khader Nawaz Khan Road, Nungambakkam, Chennai 600006',
  '+91 44 4852 9910',
  'hello@glowstudio.in',
  'Asia/Kolkata',
  'INR',
  'en',
  true,
  'Ava',
  'Vanakkam! Welcome to Glow Studio Chennai. I am Ava, your AI receptionist. You can chat or speak with me in Tamil, English, Tanglish, or Hindi!'
) on conflict (id) do nothing;

insert into public.business_members (business_id, profile_id, role)
values ('22222222-2222-4222-8222-222222222222', '11111111-1111-4111-8111-111111111111', 'owner')
on conflict (business_id, profile_id) do nothing;

insert into public.business_staff (id, business_id, name, role_title, phone, specialties) values
  ('33333333-3333-4333-8333-333333333301', '22222222-2222-4222-8222-222222222222', 'Karthik Rajan', 'Senior Hair Stylist', '+91 98401 11220', array['Haircut', 'Keratin', 'Coloring']),
  ('33333333-3333-4333-8333-333333333302', '22222222-2222-4222-8222-222222222222', 'Divya Lakshmi', 'Bridal & Skin Specialist', '+91 98401 11221', array['Bridal', 'Facial', 'Cleanup']),
  ('33333333-3333-4333-8333-333333333303', '22222222-2222-4222-8222-222222222222', 'Meera Krishnan', 'Hair Spa & Texture Artist', '+91 98401 11222', array['Hair Spa', 'Smoothening', 'Haircut'])
on conflict (id) do nothing;

insert into public.business_services (id, business_id, name, category, description, price, duration_minutes) values
  ('44444444-4444-4444-8444-444444444401', '22222222-2222-4222-8222-222222222222', 'Precision Haircut & Blowdry', 'Hair', 'Consultation, tailored haircut, relaxing wash, and blowdry finish.', 750.00, 45),
  ('44444444-4444-4444-8444-444444444402', '22222222-2222-4222-8222-222222222222', 'Botanical Hair Spa', 'Hair', 'Deep scalp massage with organic argan and hibiscus nourishing mask.', 1400.00, 60),
  ('44444444-4444-4444-8444-444444444403', '22222222-2222-4222-8222-222222222222', 'Radiance Gold Facial', 'Skin', 'Brightening 60-minute facial for instant event glow and hydration.', 1850.00, 60),
  ('44444444-4444-4444-8444-444444444404', '22222222-2222-4222-8222-222222222222', 'Keratin Smooth Therapy', 'Hair', 'Formaldehyde-free frizz control treatment lasting up to 4 months.', 4900.00, 150),
  ('44444444-4444-4444-8444-444444444405', '22222222-2222-4222-8222-222222222222', 'Bridal Consultation & Trial', 'Bridal', 'Complete look planning, saree draping consultation, and HD makeup trial.', 2500.00, 90),
  ('44444444-4444-4444-8444-444444444406', '22222222-2222-4222-8222-222222222222', 'Express Gel Manicure', 'Nails', 'Shaping, cuticle care, and chip-resistant gel polish.', 900.00, 45)
on conflict (id) do nothing;
