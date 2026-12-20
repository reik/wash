import { createClient } from '@supabase/supabase-js';

import { createClaudeClassifier } from '../_shared/claude-classifier.ts';
import { createLineDrafter } from '../_shared/line-drafter.ts';
import { createDraftLineHandler, type DraftLineDeps } from './handler.ts';

const url = Deno.env.get('SUPABASE_URL') ?? '';
const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const apiKey = Deno.env.get('ANTHROPIC_API_KEY') ?? '';

const anon = createClient(url, anonKey, { auth: { persistSession: false } });
const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

interface EventRow {
  plant_id: string;
  type: string;
  source: string;
  voice_consumed: boolean;
  occurred_at: string;
  plants: {
    owner_id: string;
    name: string;
    stage: 'newborn' | 'growing' | 'elder';
    city: string;
    species_free_text: string | null;
    species: { name_en: string | null; temperament: DraftTemperament } | null;
    profiles: { tz: string; locale: 'en' | 'ja' };
  };
}

type DraftTemperament = 'expressive' | 'stoic' | 'habitual' | 'easygoing' | 'dramatic' | null;

const deps: DraftLineDeps = {
  now: () => new Date(),

  async userIdFromRequest(request) {
    const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
    if (token === '') {
      return null;
    }
    const { data, error } = await anon.auth.getUser(token);
    return error || !data.user ? null : data.user.id;
  },

  async findEvent(eventId) {
    // Only what the line needs: no nickname or other detail about the owner.
    const { data, error } = await admin
      .from('plant_events')
      .select(`plant_id, type, source, voice_consumed, occurred_at,
        plants (owner_id, name, stage, city, species_free_text, species (name_en, temperament), profiles (tz, locale))`)
      .eq('id', eventId)
      .maybeSingle();
    if (error) {
      throw error;
    }
    if (data === null) {
      return null;
    }
    const row = data as unknown as EventRow;
    const plant = row.plants;
    return {
      plantId: row.plant_id,
      ownerId: plant.owner_id,
      type: row.type,
      source: row.source,
      voiceConsumed: row.voice_consumed,
      occurredAt: row.occurred_at,
      timeZone: plant.profiles.tz,
      language: plant.profiles.locale,
      plantName: plant.name,
      species: plant.species?.name_en ?? plant.species_free_text,
      stage: plant.stage,
      temperament: plant.species?.temperament ?? null,
      city: plant.city,
    };
  },

  async slotTaken(plantId, spokenDate, daypart) {
    const { data, error } = await admin
      .from('lines')
      .select('id')
      .eq('plant_id', plantId)
      .eq('spoken_date', spokenDate)
      .eq('daypart', daypart)
      .in('status', ['awaiting_owner', 'posted'])
      .limit(1);
    if (error) {
      throw error;
    }
    return data.length > 0;
  },

  async claimDraftCall(plantId) {
    const { data, error } = await admin.rpc('claim_draft_call', { p_plant_id: plantId });
    if (error) {
      throw error;
    }
    return data === true;
  },

  async recentEvents(plantId, since, exceptEventId) {
    const { data, error } = await admin
      .from('plant_events')
      .select('type, occurred_at')
      .eq('plant_id', plantId)
      .eq('source', 'owner_log')
      .neq('id', exceptEventId)
      .gte('occurred_at', since)
      .lte('occurred_at', new Date().toISOString())
      .order('occurred_at', { ascending: false })
      .limit(5);
    if (error) {
      throw error;
    }
    return data.map((row) => ({ type: row.type, occurredAt: row.occurred_at }));
  },

  // No SDK retries: each call counted against the ceiling is one request.
  draft: createLineDrafter({ apiKey, maxRetries: 0 }),

  checkText: createClaudeClassifier({ apiKey, fetchImpl: fetch }),

  async saveLine(line) {
    const { data, error } = await admin.rpc('save_draft_line', {
      p_event_id: line.eventId,
      p_author_id: line.authorId,
      p_body: line.body,
      p_locale: line.locale,
      p_daypart: line.daypart,
      p_spoken_date: line.spokenDate,
      p_status: line.status,
    });
    if (error) {
      throw error;
    }
    return data as string | null;
  },
};

Deno.serve(createDraftLineHandler(deps));
