import StartLogin from './StartLogin';
import styles from '../auth.module.css';

export default async function Login({searchParams}:{searchParams:Promise<{retry?:string; next?:string}>}) {
    const { retry, next } = await searchParams;
    const creating = next === '/create';
    const action = creating ? '/auth/connect?next=/create' : '/auth/connect';
    if (retry !== '1') return <StartLogin action={action} destination={creating ? '/create' : '/'} />;

    return <main className={styles.container}>
        <section className={styles.card}>
            <h1 className={styles.logo}>Fashigram</h1>
            <p role="alert" className={styles.error}>That sign-in link is no longer valid. Please try again.</p>
            <form className={styles.form} method="post" action={action}>
                <button className={styles.submitButton} type="submit">Try signing in again</button>
            </form>
            <p className={styles.footer}>{creating
                ? 'You’ll return to Create after signing in.'
                : 'You decide whether your avatar appears on your profile.'}</p>
        </section>
    </main>;
}
