import styles from '../auth.module.css';

export default async function Login({searchParams}:{searchParams:Promise<{retry?:string}>}) {
    const retry = (await searchParams).retry === '1';
    return <main className={styles.container}>
        <section className={styles.card}>
            <h1 className={styles.logo}>Fashigram</h1>
            <p>Sign in or create a shared account with Coordex. Your Fashigram username and posts stay here.</p>
            {retry && <p role="alert" className={styles.error}>That sign-in link is no longer valid. Please try again.</p>}
            <form className={styles.form} method="post" action="/auth/connect">
                <button className={styles.submitButton} type="submit">Continue with Coordex</button>
            </form>
            <p className={styles.footer}>You decide whether your avatar appears on your profile.</p>
        </section>
    </main>;
}
