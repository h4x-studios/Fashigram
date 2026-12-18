"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { demoStore } from "../demo-store";
import { useAuth, type AppUser } from "../contexts/AuthContext";
import Editor from '../credits/Editor';
import { enabled, empty, hasCredits, remap } from '../credits/model';
import Gallery from '../post/Gallery';
import { postPath } from '../paths';
import { CameraIcon } from "../components/Icons";
import { STYLES, getSubstylesForStyle } from "../data/styles";
import { useSupabaseUpload, photoError, photoTypes } from "@/hooks/useSupabaseUpload";
import { discardDraft, loadDraft, saveDraft, type Draft, type DraftPhoto } from './draft';
import styles from "./create.module.css";

// Comprehensive list of countries ISO-3166-1 Alpha-2
const COUNTRIES = [
    { code: "AF", name: "Afghanistan" },
    { code: "AL", name: "Albania" },
    { code: "DZ", name: "Algeria" },
    { code: "AS", name: "American Samoa" },
    { code: "AD", name: "Andorra" },
    { code: "AO", name: "Angola" },
    { code: "AI", name: "Anguilla" },
    { code: "AQ", name: "Antarctica" },
    { code: "AG", name: "Antigua and Barbuda" },
    { code: "AR", name: "Argentina" },
    { code: "AM", name: "Armenia" },
    { code: "AW", name: "Aruba" },
    { code: "AU", name: "Australia" },
    { code: "AT", name: "Austria" },
    { code: "AZ", name: "Azerbaijan" },
    { code: "BS", name: "Bahamas" },
    { code: "BH", name: "Bahrain" },
    { code: "BD", name: "Bangladesh" },
    { code: "BB", name: "Barbados" },
    { code: "BY", name: "Belarus" },
    { code: "BE", name: "Belgium" },
    { code: "BZ", name: "Belize" },
    { code: "BJ", name: "Benin" },
    { code: "BM", name: "Bermuda" },
    { code: "BT", name: "Bhutan" },
    { code: "BO", name: "Bolivia" },
    { code: "BA", name: "Bosnia and Herzegovina" },
    { code: "BW", name: "Botswana" },
    { code: "BV", name: "Bouvet Island" },
    { code: "BR", name: "Brazil" },
    { code: "IO", name: "British Indian Ocean Territory" },
    { code: "BN", name: "Brunei Darussalam" },
    { code: "BG", name: "Bulgaria" },
    { code: "BF", name: "Burkina Faso" },
    { code: "BI", name: "Burundi" },
    { code: "KH", name: "Cambodia" },
    { code: "CM", name: "Cameroon" },
    { code: "CA", name: "Canada" },
    { code: "CV", name: "Cape Verde" },
    { code: "KY", name: "Cayman Islands" },
    { code: "CF", name: "Central African Republic" },
    { code: "TD", name: "Chad" },
    { code: "CL", name: "Chile" },
    { code: "CN", name: "China" },
    { code: "CX", name: "Christmas Island" },
    { code: "CC", name: "Cocos (Keeling) Islands" },
    { code: "CO", name: "Colombia" },
    { code: "KM", name: "Comoros" },
    { code: "CG", name: "Congo" },
    { code: "CD", name: "Congo, the Democratic Republic of the" },
    { code: "CK", name: "Cook Islands" },
    { code: "CR", name: "Costa Rica" },
    { code: "CI", name: "Cote D'Ivoire" },
    { code: "HR", name: "Croatia" },
    { code: "CU", name: "Cuba" },
    { code: "CY", name: "Cyprus" },
    { code: "CZ", name: "Czech Republic" },
    { code: "DK", name: "Denmark" },
    { code: "DJ", name: "Djibouti" },
    { code: "DM", name: "Dominica" },
    { code: "DO", name: "Dominican Republic" },
    { code: "EC", name: "Ecuador" },
    { code: "EG", name: "Egypt" },
    { code: "SV", name: "El Salvador" },
    { code: "GQ", name: "Equatorial Guinea" },
    { code: "ER", name: "Eritrea" },
    { code: "EE", name: "Estonia" },
    { code: "ET", name: "Ethiopia" },
    { code: "FK", name: "Falkland Islands (Malvinas)" },
    { code: "FO", name: "Faroe Islands" },
    { code: "FJ", name: "Fiji" },
    { code: "FI", name: "Finland" },
    { code: "FR", name: "France" },
    { code: "GF", name: "French Guiana" },
    { code: "PF", name: "French Polynesia" },
    { code: "TF", name: "French Southern Territories" },
    { code: "GA", name: "Gabon" },
    { code: "GM", name: "Gambia" },
    { code: "GE", name: "Georgia" },
    { code: "DE", name: "Germany" },
    { code: "GH", name: "Ghana" },
    { code: "GI", name: "Gibraltar" },
    { code: "GR", name: "Greece" },
    { code: "GL", name: "Greenland" },
    { code: "GD", name: "Grenada" },
    { code: "GP", name: "Guadeloupe" },
    { code: "GU", name: "Guam" },
    { code: "GT", name: "Guatemala" },
    { code: "GN", name: "Guinea" },
    { code: "GW", name: "Guinea-Bissau" },
    { code: "GY", name: "Guyana" },
    { code: "HT", name: "Haiti" },
    { code: "HM", name: "Heard Island and Mcdonald Islands" },
    { code: "VA", name: "Holy See (Vatican City State)" },
    { code: "HN", name: "Honduras" },
    { code: "HK", name: "Hong Kong" },
    { code: "HU", name: "Hungary" },
    { code: "IS", name: "Iceland" },
    { code: "IN", name: "India" },
    { code: "ID", name: "Indonesia" },
    { code: "IR", name: "Iran, Islamic Republic of" },
    { code: "IQ", name: "Iraq" },
    { code: "IE", name: "Ireland" },
    { code: "IL", name: "Israel" },
    { code: "IT", name: "Italy" },
    { code: "JM", name: "Jamaica" },
    { code: "JP", name: "Japan" },
    { code: "JO", name: "Jordan" },
    { code: "KZ", name: "Kazakhstan" },
    { code: "KE", name: "Kenya" },
    { code: "KI", name: "Kiribati" },
    { code: "KP", name: "Korea, Democratic People's Republic of" },
    { code: "KR", name: "Korea, Republic of" },
    { code: "KW", name: "Kuwait" },
    { code: "KG", name: "Kyrgyzstan" },
    { code: "LA", name: "Lao People's Democratic Republic" },
    { code: "LV", name: "Latvia" },
    { code: "LB", name: "Lebanon" },
    { code: "LS", name: "Lesotho" },
    { code: "LR", name: "Liberia" },
    { code: "LY", name: "Libyan Arab Jamahiriya" },
    { code: "LI", name: "Liechtenstein" },
    { code: "LT", name: "Lithuania" },
    { code: "LU", name: "Luxembourg" },
    { code: "MO", name: "Macao" },
    { code: "MK", name: "Macedonia, the Former Yugoslav Republic of" },
    { code: "MG", name: "Madagascar" },
    { code: "MW", name: "Malawi" },
    { code: "MY", name: "Malaysia" },
    { code: "MV", name: "Maldives" },
    { code: "ML", name: "Mali" },
    { code: "MT", name: "Malta" },
    { code: "MH", name: "Marshall Islands" },
    { code: "MQ", name: "Martinique" },
    { code: "MR", name: "Mauritania" },
    { code: "MU", name: "Mauritius" },
    { code: "YT", name: "Mayotte" },
    { code: "MX", name: "Mexico" },
    { code: "FM", name: "Micronesia, Federated States of" },
    { code: "MD", name: "Moldova, Republic of" },
    { code: "MC", name: "Monaco" },
    { code: "MN", name: "Mongolia" },
    { code: "MS", name: "Montserrat" },
    { code: "MA", name: "Morocco" },
    { code: "MZ", name: "Mozambique" },
    { code: "MM", name: "Myanmar" },
    { code: "NA", name: "Namibia" },
    { code: "NR", name: "Nauru" },
    { code: "NP", name: "Nepal" },
    { code: "NL", name: "Netherlands" },
    { code: "AN", name: "Netherlands Antilles" },
    { code: "NC", name: "New Caledonia" },
    { code: "NZ", name: "New Zealand" },
    { code: "NI", name: "Nicaragua" },
    { code: "NE", name: "Niger" },
    { code: "NG", name: "Nigeria" },
    { code: "NU", name: "Niue" },
    { code: "NF", name: "Norfolk Island" },
    { code: "MP", name: "Northern Mariana Islands" },
    { code: "NO", name: "Norway" },
    { code: "OM", name: "Oman" },
    { code: "PK", name: "Pakistan" },
    { code: "PW", name: "Palau" },
    { code: "PS", name: "Palestinian Territory, Occupied" },
    { code: "PA", name: "Panama" },
    { code: "PG", name: "Papua New Guinea" },
    { code: "PY", name: "Paraguay" },
    { code: "PE", name: "Peru" },
    { code: "PH", name: "Philippines" },
    { code: "PN", name: "Pitcairn" },
    { code: "PL", name: "Poland" },
    { code: "PT", name: "Portugal" },
    { code: "PR", name: "Puerto Rico" },
    { code: "QA", name: "Qatar" },
    { code: "RE", name: "Reunion" },
    { code: "RO", name: "Romania" },
    { code: "RU", name: "Russian Federation" },
    { code: "RW", name: "Rwanda" },
    { code: "SH", name: "Saint Helena" },
    { code: "KN", name: "Saint Kitts and Nevis" },
    { code: "LC", name: "Saint Lucia" },
    { code: "PM", name: "Saint Pierre and Miquelon" },
    { code: "VC", name: "Saint Vincent and the Grenadines" },
    { code: "WS", name: "Samoa" },
    { code: "SM", name: "San Marino" },
    { code: "ST", name: "Sao Tome and Principe" },
    { code: "SA", name: "Saudi Arabia" },
    { code: "SN", name: "Senegal" },
    { code: "CS", name: "Serbia and Montenegro" },
    { code: "SC", name: "Seychelles" },
    { code: "SL", name: "Sierra Leone" },
    { code: "SG", name: "Singapore" },
    { code: "SK", name: "Slovakia" },
    { code: "SI", name: "Slovenia" },
    { code: "SB", name: "Solomon Islands" },
    { code: "SO", name: "Somalia" },
    { code: "ZA", name: "South Africa" },
    { code: "GS", name: "South Georgia and the South Sandwich Islands" },
    { code: "ES", name: "Spain" },
    { code: "LK", name: "Sri Lanka" },
    { code: "SD", name: "Sudan" },
    { code: "SR", name: "Suriname" },
    { code: "SJ", name: "Svalbard and Jan Mayen" },
    { code: "SZ", name: "Swaziland" },
    { code: "SE", name: "Sweden" },
    { code: "CH", name: "Switzerland" },
    { code: "SY", name: "Syrian Arab Republic" },
    { code: "TW", name: "Taiwan, Province of China" },
    { code: "TJ", name: "Tajikistan" },
    { code: "TZ", name: "Tanzania, United Republic of" },
    { code: "TH", name: "Thailand" },
    { code: "TL", name: "Timor-Leste" },
    { code: "TG", name: "Togo" },
    { code: "TK", name: "Tokelau" },
    { code: "TO", name: "Tonga" },
    { code: "TT", name: "Trinidad and Tobago" },
    { code: "TN", name: "Tunisia" },
    { code: "TR", name: "Turkey" },
    { code: "TM", name: "Turkmenistan" },
    { code: "TC", name: "Turks and Caicos Islands" },
    { code: "TV", name: "Tuvalu" },
    { code: "UG", name: "Uganda" },
    { code: "UA", name: "Ukraine" },
    { code: "AE", name: "United Arab Emirates" },
    { code: "UK", name: "United Kingdom" },
    { code: "US", name: "United States" },
    { code: "UM", name: "United States Minor Outlying Islands" },
    { code: "UY", name: "Uruguay" },
    { code: "UZ", name: "Uzbekistan" },
    { code: "VU", name: "Vanuatu" },
    { code: "VE", name: "Venezuela" },
    { code: "VN", name: "Viet Nam" },
    { code: "VG", name: "Virgin Islands, British" },
    { code: "VI", name: "Virgin Islands, U.S." },
    { code: "WF", name: "Wallis and Futuna" },
    { code: "EH", name: "Western Sahara" },
    { code: "YE", name: "Yemen" },
    { code: "ZM", name: "Zambia" },
    { code: "ZW", name: "Zimbabwe" }
];

type Photo = DraftPhoto & {
    file?: File;
    error?: string;
};

const maxPhotos = 3;

export default function CreatePost() {
    const { user, loading } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!loading && user?.is_placeholder_username) router.replace('/auth/setup?next=/create');
    }, [user, loading, router]);

    if (loading || user?.is_placeholder_username) {
        return <main className={styles.container} role="status">Checking your profile…</main>;
    }
    if (!user) {
        return (
            <main className={styles.container}>
                <section className={styles.gate}>
                    <h1 className={styles.title}>Share a look</h1>
                    <p>Sign in before choosing photos. You’ll come back here to add up to three photos and choose a style.</p>
                    <form method="post" action="/auth/connect?next=/create">
                        <button type="submit" className={styles.submitButton}>Sign in to post</button>
                    </form>
                    <Link className={styles.browse} href="/">Browse looks</Link>
                </section>
            </main>
        );
    }

    // Changing accounts must clear any photos and retry ID belonging to the previous member.
    return <PostForm key={user.id} user={user} />;
}

function PostForm({ user }: { user: AppUser }) {
    const [saved, setSaved] = useState(() => loadDraft(user.id));
    const [resume, setResume] = useState(false);
    if (saved && !resume) {
        const incomplete = saved.photos.some(photo => !photo.uploaded);
        return <main className={styles.container}>
            <section className={styles.gate}>
                <h1 className={styles.title}>Continue your look?</h1>
                <p>This tab has an unfinished draft for @{user.username}.</p>
                {incomplete && <p>Choose unfinished photos again to complete the upload.</p>}
                {saved.publication && <p>Check your profile before editing. Your last post may have gone through.</p>}
                <button type="button" className={styles.submitButton} onClick={() => {
                    // The draft may have expired while this prompt was visible.
                    setSaved(loadDraft(user.id));
                    setResume(true);
                }}>Restore draft</button>
                <button type="button" className={styles.inlineButton} onClick={() => {
                    discardDraft();
                    setSaved(null);
                }}>Discard draft</button>
            </section>
        </main>;
    }
    return <Composer user={user} initial={saved} />;
}

function Composer({ user, initial }: { user: AppUser; initial: Draft | null }) {
    const { uploadFile } = useSupabaseUpload();
    const [photos, setPhotos] = useState<Photo[]>(initial?.photos ?? []);
    const [editing,setEditing]=useState(false);
    const [credits,setCredits]=useState(enabled ? initial?.credits ?? empty : empty);
    const [uploading, setUploading] = useState(false);
    const [uploadNotice, setUploadNotice] = useState("");
    const [style, setStyle] = useState(initial?.style ?? "");
    const [substyle, setSubstyle] = useState(initial?.substyle ?? "");
    const preview = useRef<HTMLDialogElement>(null);
    const [caption, setCaption] = useState(initial?.caption ?? "");
    const [country, setCountry] = useState(initial?.country ?? "");
    const [posting, setPosting] = useState(false);
    const [postError, setPostError] = useState(initial?.publication
        ? "The previous submission was unconfirmed. Retry unchanged to avoid posting twice." : "");
    const [saveFailed, setSaveFailed] = useState(false);
    const publishArea = useRef<HTMLDivElement>(null);
    const busy = useRef(false);
    const active = useRef(true);
    const selectedStyle = STYLES.find(name => name.toLowerCase() === style.trim().toLowerCase());
    const uploaded = photos.flatMap(photo => photo.uploaded ? [photo.uploaded] : []);
    const content = {
        userId: user.id,
        countryName: COUNTRIES.find(c => c.code === country)?.name || "Everywhere",
        images: uploaded.map(image => image.url),
        imagePaths: uploaded.map(image => image.path),
        style: selectedStyle,
        substyle: substyle || undefined,
        descriptions: photos.map(photo => photo.description?.trim() || ""),
        caption,
        credits: hasCredits(credits) ? credits : undefined,
    };
    const fingerprint = JSON.stringify(content);
    const lastAttempt = useRef(initial?.publication ? { fingerprint, ...initial.publication } : null);
    const draft = useMemo(() => ({ photos, style, substyle, caption, country, credits }),
        [photos, style, substyle, caption, country, credits]);

    useEffect(() => {
        // Never include a file, signed PUT URL or serialized fingerprint.
        const retry = lastAttempt.current;
        const publication = retry?.fingerprint === fingerprint
            ? { id: retry.id, createdAt: retry.createdAt } : undefined;
        const saved = saveDraft(user.id, { ...draft, publication });
        queueMicrotask(() => { if (active.current) setSaveFailed(!saved); });
    }, [draft, fingerprint, user.id]);

    useEffect(() => {
        active.current = true;
        return () => { active.current = false; };
    }, []);

    useEffect(() => {
        // iOS and Android may leave the layout viewport unchanged as the
        // keyboard covers it. Avoid moving the action bar on focus alone.
        const viewport = window.visualViewport;
        const area = publishArea.current;
        if (!viewport || !area) return;
        const adjust = () => area.toggleAttribute('data-obscured', window.innerHeight - viewport.height > 110);
        adjust();
        viewport.addEventListener('resize', adjust);
        return () => viewport.removeEventListener('resize', adjust);
    }, []);

    useEffect(() => {
        if (!postError) return;
        // Adding the error changes the height after submit. Keep both the
        // explanation and the retry button above the fixed mobile navigation.
        publishArea.current?.scrollIntoView({ block: "center" });
        publishArea.current?.querySelector<HTMLButtonElement>('button[type="submit"]')?.focus({ preventScroll: true });
    }, [postError]);

    const ready = !!selectedStyle && uploaded.length > 0 && uploaded.length === photos.length;
    const remaining = maxPhotos - photos.length;
    const substyles = selectedStyle ? getSubstylesForStyle(selectedStyle) : [];

    function move(index: number, direction: number) {
        if (busy.current) return;
        const to = index + direction;
        if (to < 0 || to >= photos.length) return;
        setPostError("");
        const order=photos.map((_,i)=>i);
        order.splice(to,0,...order.splice(index,1));
        setCredits(value=>remap(value,order));
        setPhotos(current => {
            const next = [...current];
            next.splice(to, 0, ...next.splice(index, 1));
            return next;
        });
    }

    async function upload(batch: Photo[]) {
        if (busy.current) return;
        busy.current = true;
        setUploading(true);
        setPostError("");
        try {
            for (const photo of batch) {
                if (!active.current || !photo.file) return;
                const update = (result: Photo) => {
                    setPhotos(current => current.map(item => item.id === photo.id ? result : item));
                };
                update({ ...photo, error: undefined });
                const result = await uploadFile(photo.file, error => update({ ...photo, error }));
                if (result) update({ ...photo, error: undefined, uploaded: result });
            }
        } finally {
            setUploading(false);
            busy.current = false;
        }
    }

    function addPhotos(event: ChangeEvent<HTMLInputElement>) {
        const files = Array.from(event.target.files || []);
        event.target.value = "";
        if (busy.current || !files.length || !remaining) return;
        const batch = files.slice(0, remaining).map(file => ({ id: crypto.randomUUID(), file }));
        setUploadNotice(files.length > remaining
            ? "This look can have up to three photos. Extra files were skipped."
            : "");
        setPhotos(current => [...current, ...batch]);
        void upload(batch);
    }

    function reattach(photo: Photo, event: ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];
        if (busy.current || !file) return;
        const replacement = { ...photo, file };
        setPhotos(current => current.map(item => item.id === photo.id ? replacement : item));
        void upload([replacement]);
    }

    function removePhoto(id: string) {
        if (busy.current) return;
        setUploadNotice("");
        setPostError("");
        const keep=photos.map((_,i)=>i).filter(i=>photos[i].id!==id);
        setCredits(value=>keep.length ? remap(value,keep) : empty);
        setPhotos(current => current.filter(photo => photo.id !== id));
    }

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy.current || !ready || !selectedStyle) return;
        busy.current = true;
        setPosting(true);
        setPostError("");

        try {
            // A lost response can follow a successful write. Reuse its ID whenever the same content is retried.
            if (lastAttempt.current?.fingerprint !== fingerprint) {
                lastAttempt.current = { fingerprint, id: crypto.randomUUID(), createdAt: new Date().toISOString() };
            }
            const { id, createdAt } = lastAttempt.current;
            // Checkpoint the key synchronously before the request can leave the page.
            setSaveFailed(!saveDraft(user.id, { ...draft, publication: { id, createdAt } }));
            const newId = await demoStore.savePost({
                ...content,
                style: selectedStyle,
                id,
                createdAt,
                username: user.username,
                avatarUrl: user.avatar_url,
            });
            if (!newId) throw Error('Missing post ID');
            // A committed publication must not strand the author in a pending client transition.
            if (loadDraft(user.id)?.publication?.id === id) discardDraft();
            if (active.current) window.location.replace(postPath({ id: newId, username: user.username }));
        } catch (err) {
            setPostError(err instanceof Error && err.message==='credits' ?
                "Your wardrobe changed. Review What I wore before posting again." : "We couldn’t confirm your post. Your photos and details are still here. Try again.");
            busy.current = false;
            setPosting(false);
        }
    }

    return (
        <main className={styles.container}>
            <h1 className={styles.title}>Share a look</h1>
            {saveFailed && <p className={styles.error} role="alert">Draft recovery is unavailable. Keep this tab open while posting.</p>}
            <form className={styles.form} onSubmit={handleSubmit}>
                <fieldset className={styles.photos} disabled={posting || uploading}>
                    <legend className={styles.label}>Photos <span className={styles.muted}>{photos.length} of {maxPhotos}</span></legend>
                    <p id="photo-help" className={styles.helperText}>
                        Add 1–3 photos in order. JPEG, PNG, GIF or WebP, up to 10 MB each.
                    </p>
                    <ol className={styles.photoList}>
                        {photos.map((photo, index) => (
                            <li key={photo.id} className={styles.photo}>
                                <div className={styles.preview}>
                                    {photo.uploaded && <Image unoptimized fill src={photo.uploaded.url}
                                        alt={`Photo ${index + 1}`} style={{ objectFit: 'cover' }} />}
                                    <span>{index === 0 ? '1 · Cover' : index + 1}</span>
                                </div>
                                {photo.file && <span className={styles.filename} title={photo.file.name}>{photo.file.name}</span>}
                                {photo.error ? (
                                    <>
                                        <p className={styles.error} role="alert">{photo.error}</p>
                                        {photo.file && !photoError(photo.file) && (
                                            <button className={styles.inlineButton} type="button"
                                                aria-label={`Retry photo ${index + 1}`} onClick={() => void upload([photo])}>
                                                Retry
                                            </button>
                                        )}
                                    </>
                                ) : !photo.uploaded && (photo.file
                                    ? <span className={styles.helperText}>Uploading…</span>
                                    : <label className={styles.reattach}>
                                        Choose again
                                        <input type="file" accept={photoTypes.join(',')} className={styles.fileInput}
                                            aria-label={`Choose photo ${index + 1} again`}
                                            onChange={event => reattach(photo, event)} />
                                    </label>)}
                                {photos.length > 1 && <div className={styles.order}>
                                    {index > 0 && <button type="button" aria-label={`Move photo ${index + 1} earlier`}
                                        onClick={() => move(index, -1)}>←</button>}
                                    {index < photos.length - 1 && <button type="button" aria-label={`Move photo ${index + 1} later`}
                                        onClick={() => move(index, 1)}>→</button>}
                                </div>}
                                <button className={styles.inlineButton} type="button"
                                    aria-label={`Remove photo ${index + 1}`} onClick={() => removePhoto(photo.id)}>
                                    Remove
                                </button>
                            </li>
                        ))}
                        {remaining > 0 && <li>
                            <label className={styles.uploadSection}>
                                <CameraIcon />
                                {photos.length ? 'Add' : 'Add photos'}
                                <input type="file" multiple accept={photoTypes.join(',')} aria-describedby="photo-help"
                                    className={styles.fileInput} onChange={addPhotos} />
                            </label>
                        </li>}
                    </ol>
                    {!!photos.length && <details className={styles.descriptions}>
                        <summary>Photo descriptions (optional)</summary>
                        <p className={styles.helperText}>Describe the clothes in each photo for people who use a screen reader.</p>
                        {photos.map((photo, index) => <label key={photo.id}>Photo {index + 1}
                            <input className={styles.input} maxLength={240} value={photo.description || ""}
                                onChange={event => {
                                    const value = event.target.value;
                                    setPostError("");
                                    setPhotos(current => current.map(item => item.id === photo.id ? { ...item, description: value } : item));
                                }} />
                        </label>)}
                    </details>}
                    <div role="status" className={styles.helperText}>{uploadNotice}</div>
                </fieldset>
                {enabled && !!uploaded.length && uploaded.length===photos.length && <div>
                    <button type="button" className={styles.review} disabled={uploading||posting}
                        onClick={()=>setEditing(true)}>{hasCredits(credits)?'Edit credits':'What I wore · Add from Coordex'}</button>
                    {hasCredits(credits) && <p className={styles.helperText}>{[credits.coord?.title,...credits.pieces.map(p=>p.label)].filter(Boolean).join(' · ')}</p>}
                </div>}

                <div>
                    <label className={styles.label} htmlFor="post-style">I am posting this as:</label>
                    <input id="post-style" list="styles" placeholder="+ Set style" className={styles.input}
                        required disabled={posting} value={style} autoComplete="off" aria-describedby="style-help" aria-invalid={!!style && !selectedStyle}
                        onChange={e => {
                            if (selectedStyle?.toLowerCase() !== e.target.value.trim().toLowerCase()) setSubstyle("");
                            setStyle(e.target.value);
                            setPostError("");
                        }} />
                    <datalist id="styles">
                        {STYLES.map(name => <option key={name} value={name} />)}
                    </datalist>
                    <p id="style-help" className={style && !selectedStyle ? styles.error : styles.helperText}>
                        {style && !selectedStyle
                            ? 'Choose a style from the list.'
                            : 'Choose one main style. Others can suggest additional styles.'}
                    </p>
                </div>

                {substyles.length > 0 && <div>
                    <label className={styles.label} htmlFor="substyle">Substyle <span className={styles.muted}>(optional)</span></label>
                    <select id="substyle" className={styles.input} disabled={posting} value={substyle}
                        onChange={event => { setSubstyle(event.target.value); setPostError(""); }}>
                        <option value="">No substyle</option>
                        {substyles.map(name => <option key={name}>{name}</option>)}
                    </select>
                </div>}

                <div>
                    <label className={styles.label} htmlFor="caption">Caption <span className={styles.muted}>(optional)</span></label>
                    <textarea id="caption" className={styles.input} placeholder="Write about this look…"
                        disabled={posting} value={caption} onChange={e => { setCaption(e.target.value); setPostError(""); }} />
                </div>

                <div>
                    <label className={styles.label} htmlFor="country">Country <span className={styles.muted}>(optional)</span></label>
                    <select id="country" className={styles.input} disabled={posting} value={country}
                        onChange={e => { setCountry(e.target.value); setPostError(""); }}>
                        <option value="">Everywhere</option>
                        {COUNTRIES.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
                    </select>
                </div>

                {(photos.length > 0 || caption || style || country) && !saveFailed &&
                    <p className={styles.helperText}>Draft kept in this tab for up to 12 hours. Unfinished uploads need to be selected again.</p>}
                <div ref={publishArea} className={styles.actions}>
                    {postError && <p role="alert" className={styles.error}>{postError}</p>}
                    <button className={styles.review} type="button" disabled={!ready || uploading || posting}
                        onClick={() => preview.current?.showModal()}>Preview look</button>
                    <button className={styles.submitButton} type="submit" disabled={!ready || uploading || posting}>
                        {posting ? 'Posting…' : uploading ? 'Uploading…' : postError ? 'Retry post' : 'Post'}
                    </button>
                </div>
            </form>
            {editing && <Editor images={uploaded.map(image=>image.url)} initial={credits} onClose={()=>setEditing(false)}
                onSave={value=>{setCredits(value);setEditing(false);setPostError('');}}/>}
            <dialog ref={preview} className={styles.dialog} aria-label="Preview look">
                <div className={styles.previewTitle}>
                    <strong>{selectedStyle}{substyle && ' · ' + substyle}</strong>
                    <button type="button" className={styles.inlineButton} onClick={() => preview.current?.close()}>Done</button>
                </div>
                {ready && <Gallery key={photos.map(photo => photo.id).join(':')} images={uploaded.map(image => image.url)}
                    descriptions={photos.map(photo => photo.description || '')} style={selectedStyle || ''} username={user.username} />}
                {hasCredits(credits) && <p>What I wore · {[credits.coord?.title,...credits.pieces.map(p=>p.label)].filter(Boolean).join(' · ')}</p>}
                <p>{caption}</p>
                <p>{COUNTRIES.find(c => c.code === country)?.name || 'Everywhere'}</p>
            </dialog>
        </main>
    );
}
