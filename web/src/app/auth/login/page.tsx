import styles from '../auth.module.css';

export default async function Login({searchParams}:{searchParams:Promise<{retry?:string; next?:string}>}) {
    const { retry, next } = await searchParams;
    const creating = next === '/create';
    return <main className={styles.container}>
        <section className={styles.card}>
            <h1 className={styles.logo}>Fashigram</h1>
            <p>Sign in or create a shared account with Coordex. Your Fashigram username and posts stay here.</p>
            {retry === '1' && <p role="alert" className={styles.error}>That sign-in link is no longer valid. Please try again.</p>}
            <form className={styles.form} method="post" action={creating ? '/auth/connect?next=/create' : '/auth/connect'}>
                <button className={styles.submitButton} type="submit">Continue with Coordex</button>
            </form>
            <p className={styles.footer}>{creating
                ? 'You’ll return to Create after signing in.'
                : 'You decide whether your avatar appears on your profile.'}</p>
        </section>
    </main>;
}
