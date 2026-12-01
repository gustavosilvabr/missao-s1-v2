import { useEffect, useState } from 'react';
import type { PresenceMember } from '../../types/app';
import { supabase } from '../../lib/supabase/client';

export function usePresence(userId?: string, displayName?: string, subjectSlug?: string) {
  const [members, setMembers] = useState<PresenceMember[]>([]);

  useEffect(() => {
    const client = supabase;
    if (!client || !userId || !displayName) {
      setMembers([]);
      return;
    }

    const channel = client.channel('simulado-cesd-online', {
      config: { presence: { key: userId } },
    });

    const sync = () => {
      const state = channel.presenceState<PresenceMember>();
      const unique = new Map<string, PresenceMember>();
      Object.values(state).flat().forEach((item) => {
        if (item?.user_id) unique.set(item.user_id, item);
      });
      setMembers([...unique.values()].sort((a, b) => a.display_name.localeCompare(b.display_name, 'pt-BR')));
    };

    channel.on('presence', { event: 'sync' }, sync);
    channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await channel.track({
          user_id: userId,
          display_name: displayName,
          subject_slug: subjectSlug,
          online_at: new Date().toISOString(),
        } satisfies PresenceMember);
        sync();
      }
    });

    return () => {
      void client.removeChannel(channel);
    };
  }, [userId, displayName, subjectSlug]);

  return members;
}
