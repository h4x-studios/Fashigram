"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "./page.module.css";
import { demoStore, PostData } from "./demo-store";
import { LoadingGrid, FeedError, Tiles, TopFeed } from "./feed/FeedResults";
import { getSubstylesForStyle, hasSubstyles } from "./data/styles";
import FilterDropdown from "./feed/FilterDropdown";
import useFeedFilters from "./feed/useFeedFilters";
import { filterPosts } from "../domain/feed";
import { useAuth } from "./contexts/AuthContext";
import {
  StarIcon,
  HangerIcon,
  GlobeIcon,
  ChevronRightIcon
} from "./components/Icons";

export default function Home() {
  const router = useRouter();
  const { user } = useAuth();

  // Prompt for username if it is still a placeholder (e.g. Google Login fallback)
  useEffect(() => {
    if (user?.is_placeholder_username) {
      router.push("/auth/setup");
    }
  }, [user, router]);

  const { filters, change } = useFeedFilters();
  const { sort: activeTab, style: styleFilter, substyle: substyleFilter, country: countryFilter } = filters;

  const [allPosts, setAllPosts] = useState<PostData[]>([]);
  const [status, setStatus] = useState<"pending" | "ready" | "error">("pending");
  const [attempt, setAttempt] = useState(0);
  const [suggestions, setSuggestions] = useState<{
    style: string; substyle: string | null; attempt: number; ids: Set<string> | null;
  }>();
  const needsSuggestions = !!styleFilter && hasSubstyles(styleFilter);

  useEffect(() => {
    let current = true;
    demoStore.getAllPosts().then(posts => {
      if (!current) return;
      setAllPosts(posts);
      setStatus("ready");
    }).catch(() => { if (current) setStatus("error"); });
    return () => { current = false; };
  }, [attempt]);

  useEffect(() => {
    if (!styleFilter || !needsSuggestions) return;
    let current = true;
    const publish = (ids: Set<string> | null) => {
      if (current) setSuggestions({ style: styleFilter, substyle: substyleFilter, attempt, ids });
    };
    demoStore.getPostIdsWithSuggestedSubstyles(styleFilter, substyleFilter).then(publish, () => publish(null));
    return () => { current = false; };
  }, [styleFilter, substyleFilter, needsSuggestions, attempt]);

  const currentSuggestions = needsSuggestions && suggestions?.style === styleFilter &&
    suggestions.substyle === substyleFilter && suggestions.attempt === attempt ? suggestions : undefined;
  const posts = useMemo(() => filterPosts(allPosts, filters, currentSuggestions?.ids ?? undefined),
    [allPosts, filters, currentSuggestions]);
  const failed = status === "error" || currentSuggestions?.ids === null;
  const loading = status === "pending" || (needsSuggestions && !currentSuggestions);

  // Get unique countries from ALL posts
  const countries = Array.from(new Set(
    allPosts
      .map(p => p.countryName)
      .filter((c): c is string => !!c && c !== 'Everywhere')
  )).sort();

  // STORY 3: Get substyles for selected style
  const availableSubstyles = styleFilter ? getSubstylesForStyle(styleFilter) : [];
  const showSubstyleFilter = styleFilter && hasSubstyles(styleFilter);

  return (
    <div className={styles.container}>
      <aside className={styles.controls} aria-label="Discovery filters">
        <div className={styles.masthead}>
          <span>Style archive</span>
          <h1>Street<br /><em>snaps.</em></h1>
          <p>Discover fashion through the styles people wear.</p>
        </div>
        <div className={styles.tabs}>
          <button
            className={`${styles.tab} ${activeTab === 'new' ? styles.tabActive : ''}`}
            aria-pressed={activeTab === 'new'}
            onClick={() => change({ sort: 'new' })}
          >
            New
          </button>
          <button
            className={`${styles.tab} ${activeTab === 'top' ? styles.tabActive : ''}`}
            aria-pressed={activeTab === 'top'}
            onClick={() => change({ sort: 'top' })}
          >
            Top
          </button>
          <span className={styles.eyebrow}>{activeTab === 'top' ? 'Top looks' : 'Latest looks'}</span>
        </div>

        {/* Filters */}
        <div className={styles.filters}>
          {/* Row 1: Style and Location side-by-side */}
          <div className={styles.filterRow}>
            <FilterDropdown
              homeSearch
              selectedValue={styleFilter}
              selectedSubstyle={substyleFilter}
              onSelect={(style, substyle) => change({ style, substyle })}
              placeholder="Search Styles..."
              icon={
                <StarIcon
                  className={styleFilter ? styles.starIconActive : styles.starIcon}
                  filled={!!styleFilter}
                />
              }
              allLabel="All Styles"
              rightAction={styleFilter ? (
                <Link
                  href={`/style/${encodeURIComponent(styleFilter)}`}
                  className={styles.styleChevron}
                  aria-label={`Explore ${styleFilter}`}
                >
                  <ChevronRightIcon />
                </Link>
              ) : undefined}
            />

            <FilterDropdown
              options={countries}
              selectedValue={countryFilter}
              onSelect={country => change({ country })}
              placeholder="Search Countries..."
              icon={
                <GlobeIcon
                  className={countryFilter ? styles.globeIconActive : styles.globeIcon}
                />
              }
              allLabel="Everywhere"
            />
          </div>

          {/* Row 2: Substyle (Conditional, Full Width) */}
          {showSubstyleFilter && (
            <div className={styles.filterFullWidth}>
              <FilterDropdown
                options={availableSubstyles}
                selectedValue={substyleFilter}
                onSelect={substyle => change({ substyle })}
                placeholder={`All ${styleFilter}`}
                icon={
                  <StarIcon
                    className={substyleFilter ? styles.starIconActive : styles.starIcon}
                    filled={!!substyleFilter}
                  />
                }
                allLabel={`All ${styleFilter}`}
              />
            </div>
          )}
        </div>

      </aside>
      <main className={styles.feedGrid} aria-label="Looks">
        <h2 className={styles.desktopTitle}>{activeTab === 'top' ? 'Top looks' : 'Latest looks'}</h2>
        {failed ? (
          <FeedError onRetry={() => { setStatus("pending"); setAttempt(n => n + 1); }} />
        ) : loading ? <LoadingGrid /> : posts.length ? (
          activeTab === "top" ? <TopFeed posts={posts} /> : <Tiles posts={posts} />
        ) : styleFilter || countryFilter ? (
          <div className={styles.emptyState} role="status">
            <h2>No matching looks</h2>
            <p>No posts match {[styleFilter, substyleFilter, countryFilter].filter(Boolean).join(" · ")} yet.</p>
            <button type="button" onClick={() => change({ style: null, substyle: null, country: null })}>
              Clear Filters
            </button>
          </div>
        ) : (
          <div className={styles.emptyState} role="status">
            <div className={styles.hanger}><HangerIcon /></div>
            <h2>The first look could be yours.</h2>
            <p>Share an outfit, name its style and start your fashion archive.</p>
            <Link className={styles.createButton} href="/create">Share the first look</Link>
            <button type="button" className={styles.browse}
              onClick={() => window.dispatchEvent(new Event("fashigram:search-style"))}>
              Browse styles
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
