export async function createContribution(
  title: string,
  description: string,
  type: string,
  imageUrl: string,
  userEmail: string,
  userId: string,
  status: 'pending' | 'approved' | 'rejected' = 'pending'
): Promise<{ data: Contribution | null; error: Error | null }> {
  const client = getSupabase();
  if (!client) {
    return {
      data: null,
      error: new Error('Contribution submission is unavailable because the server is not configured.')
    };
  }

  const id = generateUUID();
  const createdAt = new Date().toISOString();
  const content = JSON.stringify({ description, imageUrl, type, userEmail, userId });

  try {
    const { data, error } = await client
      .from('contributions')
      .insert({
        title,
        content,
        status,
        reporter_id: userId,
        created_at: createdAt
      })
      .select('id, title, content, status, created_at')
      .single();

    if (error) throw error;
    if (!data) {
      throw new Error('The server did not confirm that the contribution was saved.');
    }

    const savedContribution: Contribution = {
      id: data.id,
      title: data.title,
      status: data.status || status,
      created_at: data.created_at || createdAt,
      description,
      imageUrl,
      type,
      userEmail,
      userId
    };

    // Cache only after the database confirms the write. This cache is not a queue.
    try {
      const stored = localStorage.getItem('supabase_emulated_contributions') || '[]';
      const parsed: unknown = JSON.parse(stored);
      const list: Contribution[] = Array.isArray(parsed) ? parsed : [];
      list.unshift(savedContribution);
      localStorage.setItem('supabase_emulated_contributions', JSON.stringify(list));
    } catch (cacheError) {
      console.warn('Contribution saved remotely, but local cache update failed:', cacheError);
    }

    return { data: savedContribution, error: null };
  } catch (err: any) {
    const message = getFriendlyErrorMessage(err);
    console.error('Contribution database submission failed:', message);
    return {
      data: null,
      error: err instanceof Error ? err : new Error(message)
    };
  }
}