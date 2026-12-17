import { createClient } from '@supabase/supabase-js';

// The browser uses the normal PostgREST query builder. The same-origin server
// supplies the scoped session and selects the physical Fashigram tables.
export const supabase = createClient('https://fashigram.invalid','same-origin', {
    auth: { persistSession:false,autoRefreshToken:false,detectSessionInUrl:false },
    global: {
        fetch: async (input, init) => {
            const url = new URL(String(input));
            if (url.origin !== 'https://fashigram.invalid' || !url.pathname.startsWith('/rest/v1/'))
                throw Error('Unsupported data request');
            const headers = new Headers(init?.headers);
            headers.delete('authorization');
            headers.delete('apikey');
            return fetch('/api/data/'+url.pathname.slice(9)+url.search, {...init,headers,cache:'no-store'});
        }
    }
});

export async function currentMember() {
    const response = await fetch('/api/session',{cache:'no-store'});
    if(!response.ok) throw Error('Unable to verify your session.');
    return response.json();
}
