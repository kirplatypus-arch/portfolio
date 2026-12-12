import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpDown,
  Check,
  Clapperboard,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Globe2,
  Images,
  ImagePlus,
  Leaf,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  Upload,
  Video,
  X,
} from "lucide-react";

const DATABASE_NAME = "fieldnotes-portfolio";
const STORE_NAME = "publications";
const DEFAULT_CATEGORIES = ["Photography", "Art direction", "Film", "Editorial", "Design", "Illustration", "Other"];
const SAMPLE_PUBLICATION_IDS = [
  "starter-quiet-hours",
  "starter-soft-forms",
  "starter-slow-living",
  "starter-material-study",
  "starter-between-lines",
  "starter-golden-hour",
];

function normalizeWebsiteUrl(value) {
  const trimmed = value.trim();
  if (!trimmed) return null;

  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function getPublications(db) {
  const transaction = db.transaction(STORE_NAME, "readonly");
  return requestResult(transaction.objectStore(STORE_NAME).getAll());
}

async function removeSamplePublications(db) {
  const transaction = db.transaction(STORE_NAME, "readwrite");
  const store = transaction.objectStore(STORE_NAME);
  SAMPLE_PUBLICATION_IDS.forEach((id) => store.delete(id));
  await transactionDone(transaction);
}

function transactionDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

async function savePublication(db, publication) {
  const transaction = db.transaction(STORE_NAME, "readwrite");
  transaction.objectStore(STORE_NAME).put(publication);
  await transactionDone(transaction);
}

async function deletePublication(db, id) {
  const transaction = db.transaction(STORE_NAME, "readwrite");
  transaction.objectStore(STORE_NAME).delete(id);
  await transactionDone(transaction);
}

function App() {
  const [works, setWorks] = useState([]);
  const [activeFilter, setActiveFilter] = useState("All work");
  const [mediaFilter, setMediaFilter] = useState("All media");
  const [sortOrder, setSortOrder] = useState("newest");
  const [search, setSearch] = useState("");
  const [viewingWork, setViewingWork] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [database, setDatabase] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [sitePreviewUrl, setSitePreviewUrl] = useState("");
  const [selectedSitePreview, setSelectedSitePreview] = useState(null);
  const [removeSitePreview, setRemoveSitePreview] = useState(false);
  const [projectKind, setProjectKind] = useState("media");
  const [siteUrl, setSiteUrl] = useState("");
  const [formTitle, setFormTitle] = useState("");
  const [formCategory, setFormCategory] = useState("Photography");
  const [isCustomCategory, setIsCustomCategory] = useState(false);
  const [formYear, setFormYear] = useState(String(new Date().getFullYear()));
  const [formDescription, setFormDescription] = useState("");
  const [formCreator, setFormCreator] = useState("");
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const fileInputRef = useRef(null);
  const objectUrlsRef = useRef(new Set());

  useEffect(() => {
    let isMounted = true;
    let openedDb;

    async function loadPortfolio() {
      try {
        openedDb = await openDatabase();
        await removeSamplePublications(openedDb);
        const publications = await getPublications(openedDb);

        if (!isMounted) {
          openedDb.close();
          return;
        }

        const hydratedWorks = publications.map((work) => {
          const hydratedWork = { ...work };
          if (work.media) {
            hydratedWork.src = URL.createObjectURL(work.media);
            objectUrlsRef.current.add(hydratedWork.src);
          }
          if (work.previewMedia) {
            hydratedWork.previewSrc = URL.createObjectURL(work.previewMedia);
            objectUrlsRef.current.add(hydratedWork.previewSrc);
          }
          return hydratedWork;
        });
        setDatabase(openedDb);
        setWorks(hydratedWorks.sort((a, b) => b.year.localeCompare(a.year)));
      } catch {
        if (isMounted) setError("Your portfolio couldn’t be loaded. Please refresh and try again.");
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadPortfolio();
    return () => {
      isMounted = false;
      openedDb?.close();
      objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      objectUrlsRef.current.clear();
    };
  }, []);

  const categories = useMemo(
    () => ["All work", ...new Set(works.map((work) => work.category))],
    [works],
  );

  useEffect(() => {
    if (!categories.includes(activeFilter)) setActiveFilter("All work");
  }, [categories, activeFilter]);

  const visibleWorks = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return works.filter((work) => {
      const matchesCategory = activeFilter === "All work" || work.category === activeFilter;
      const matchesMedia =
        mediaFilter === "All media" ||
        (mediaFilter === "Images" && work.type === "image") ||
        (mediaFilter === "Videos" && work.type === "video") ||
        (mediaFilter === "Websites" && work.type === "website");
      const matchesSearch =
        !normalizedSearch ||
        `${work.title} ${work.category} ${work.year} ${work.creator || ""} ${work.siteUrl || ""}`.toLowerCase().includes(normalizedSearch);
      return matchesCategory && matchesMedia && matchesSearch;
    }).sort((a, b) => {
      if (sortOrder === "oldest") return a.year.localeCompare(b.year) || a.title.localeCompare(b.title);
      if (sortOrder === "title") return a.title.localeCompare(b.title);
      return b.year.localeCompare(a.year) || a.title.localeCompare(b.title);
    });
  }, [works, activeFilter, mediaFilter, search, sortOrder]);

  const featuredWorks = useMemo(
    () => works.filter((work) => (
      work.type === "website"
        ? Boolean(normalizeWebsiteUrl(work.siteUrl))
        : Boolean(work.src)
    )),
    [works],
  );
  const featuredWork = featuredWorks.length
    ? featuredWorks[featuredIndex % featuredWorks.length]
    : null;

  useEffect(() => {
    if (!viewingWork) return undefined;
    function handleKeyDown(event) {
      if (event.key === "Escape") setViewingWork(null);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [viewingWork]);

  function openCreateModal() {
    setEditingId(null);
    setFormTitle("");
    setFormCategory("Photography");
    setIsCustomCategory(false);
    setFormYear(String(new Date().getFullYear()));
    setFormDescription("");
    setFormCreator("");
    setSelectedFile(null);
    setSitePreviewUrl("");
    setSelectedSitePreview(null);
    setRemoveSitePreview(false);
    setProjectKind("media");
    setSiteUrl("");
    setPreviewUrl("");
    setError("");
    setIsModalOpen(true);
  }

  function openEditModal(work) {
    setEditingId(work.id);
    setFormTitle(work.title);
    setFormCategory(work.category);
    setIsCustomCategory(!DEFAULT_CATEGORIES.includes(work.category));
    setFormYear(work.year);
    setFormDescription(work.description || "");
    setFormCreator(work.creator || "");
    setProjectKind(work.type === "website" ? "website" : "media");
    setSiteUrl(work.siteUrl || "");
    setSelectedFile(null);
    const editSitePreview = work.previewMedia ? URL.createObjectURL(work.previewMedia) : "";
    if (editSitePreview) objectUrlsRef.current.add(editSitePreview);
    setSitePreviewUrl(editSitePreview);
    setSelectedSitePreview(null);
    setRemoveSitePreview(false);
    const editPreview = work.media ? URL.createObjectURL(work.media) : work.src || "";
    if (editPreview.startsWith("blob:")) objectUrlsRef.current.add(editPreview);
    setPreviewUrl(editPreview);
    setError("");
    setIsModalOpen(true);
  }

  function closeModal() {
    [previewUrl, sitePreviewUrl].forEach((url) => {
      if (url && url.startsWith("blob:")) {
        URL.revokeObjectURL(url);
        objectUrlsRef.current.delete(url);
      }
    });
    setIsModalOpen(false);
    setSelectedFile(null);
    setSelectedSitePreview(null);
    setPreviewUrl("");
    setSitePreviewUrl("");
    setError("");
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
      setError("Please choose an image or video file.");
      event.target.value = "";
      return;
    }
    if (previewUrl && previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
      objectUrlsRef.current.delete(previewUrl);
    }
    const url = URL.createObjectURL(file);
    objectUrlsRef.current.add(url);
    setSelectedFile(file);
    setPreviewUrl(url);
    setError("");
  }

  function handleSitePreviewChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Website preview images must be image files.");
      event.target.value = "";
      return;
    }
    if (sitePreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(sitePreviewUrl);
      objectUrlsRef.current.delete(sitePreviewUrl);
    }
    const url = URL.createObjectURL(file);
    objectUrlsRef.current.add(url);
    setSelectedSitePreview(file);
    setSitePreviewUrl(url);
    setRemoveSitePreview(false);
    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!database) {
      setError("Your portfolio is still getting ready. Please try again in a moment.");
      return;
    }
    const existing = editingId ? works.find((work) => work.id === editingId) : null;
    if (projectKind === "media" && !selectedFile && !existing?.media && !existing?.src) {
      setError("Choose an image or video to publish.");
      return;
    }
    const normalizedSiteUrl = projectKind === "website" ? normalizeWebsiteUrl(siteUrl) : null;
    if (projectKind === "website" && !normalizedSiteUrl) {
      setError("Enter a valid website URL beginning with http:// or https://.");
      return;
    }
    if (!formCategory.trim()) {
      setError("Add a name for your custom category.");
      return;
    }

    if (!formTitle.trim()) {
      setError("Give your publication a name.");
      return;
    }
    if (formYear.length !== 4) {
      setError("Enter the year as four digits.");
      return;
    }

    setIsSaving(true);
    setError("");
    const id = editingId || crypto.randomUUID();
    const fileIsVideo = selectedFile
      ? selectedFile.type.startsWith("video/")
      : existing?.type === "video";
    const publication = {
      id,
      title: formTitle.trim(),
      category: formCategory.trim(),
      year: formYear.trim(),
      description: formDescription.trim(),
      creator: formCreator.trim(),
      type: projectKind === "website" ? "website" : fileIsVideo ? "video" : "image",
      size: existing?.size || (works.length % 3 === 0 ? "landscape" : "portrait"),
      ...(projectKind === "website"
        ? {
            siteUrl: normalizedSiteUrl,
            ...(!removeSitePreview && (selectedSitePreview || existing?.previewMedia)
              ? { previewMedia: selectedSitePreview || existing.previewMedia }
              : {}),
          }
        : selectedFile
          ? { media: selectedFile }
          : existing?.media
            ? { media: existing.media }
            : { src: existing?.src }),
    };

    try {
      await savePublication(database, publication);
      const nextSrc = projectKind === "website" ? "" : selectedFile ? URL.createObjectURL(selectedFile) : existing.src;
      if (nextSrc) objectUrlsRef.current.add(nextSrc);
      const nextPreviewSrc = projectKind === "website" && !removeSitePreview
        ? selectedSitePreview
          ? URL.createObjectURL(selectedSitePreview)
          : existing?.previewSrc
        : "";
      if (nextPreviewSrc && nextPreviewSrc !== existing?.previewSrc) objectUrlsRef.current.add(nextPreviewSrc);
      if ((selectedFile || projectKind === "website") && existing?.src?.startsWith("blob:")) {
        URL.revokeObjectURL(existing.src);
        objectUrlsRef.current.delete(existing.src);
      }
      if (
        existing?.type === "website" &&
        existing.previewSrc?.startsWith("blob:") &&
        (projectKind !== "website" || removeSitePreview || selectedSitePreview)
      ) {
        URL.revokeObjectURL(existing.previewSrc);
        objectUrlsRef.current.delete(existing.previewSrc);
      }
      setWorks((current) =>
        [ ...current.filter((work) => work.id !== id), {
          ...publication,
          ...(nextSrc ? { src: nextSrc } : {}),
          ...(nextPreviewSrc ? { previewSrc: nextPreviewSrc } : {}),
        } ].sort(
          (a, b) => b.year.localeCompare(a.year),
        ),
      );
      if (viewingWork?.id === id) setViewingWork(null);
      closeModal();
    } catch (saveError) {
      const reason = saveError instanceof Error ? ` (${saveError.message})` : "";
      setError(`We couldn’t save this publication${reason}. Check your browser storage and try again.`);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(work) {
    if (!database || !window.confirm(`Delete “${work.title}” from your portfolio?`)) return;
    try {
      await deletePublication(database, work.id);
      if (work.src?.startsWith("blob:")) {
        URL.revokeObjectURL(work.src);
        objectUrlsRef.current.delete(work.src);
      }
      if (work.previewSrc?.startsWith("blob:")) {
        URL.revokeObjectURL(work.previewSrc);
        objectUrlsRef.current.delete(work.previewSrc);
      }
      setWorks((current) => current.filter((item) => item.id !== work.id));
    } catch {
      setError("This publication couldn’t be deleted. Please try again.");
    }
  }

  return (
    <main>
      <header className="topbar">
        <a className="wordmark" href="#home" aria-label="Fieldnotes home">
          <span className="wordmark-icon"><Leaf size={19} strokeWidth={2} /></span>
          <span>fieldnotes<span className="wordmark-period">.</span></span>
        </a>
        <nav className="topnav" aria-label="Main navigation">
          <a href="#work">Selected work</a>
          <a href="#about">About</a>
          <a href="#contact">Get in touch</a>
        </nav>
        <button className="button button-dark topbar-cta" onClick={openCreateModal}>
          <Plus size={16} strokeWidth={2} /> Add a project
        </button>
      </header>

      <section className="hero" id="home">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> YOUR VERY OWN CREATIVE CORNER</div>
          <h1>A space for<br />things made <em>by you.</em></h1>
          <div className="hero-bottom">
            <p>Your projects, your images, your films. A growing collection of the things you’ve made along the way.</p>
            <a className="text-link" href="#work">Explore selected work <ArrowDown size={15} /></a>
          </div>
        </div>
        <div className="hero-art" role="region" aria-roledescription="carousel" aria-label="Featured creations">
          {featuredWork ? (
            <>
              <div
                className="hero-project-slide"
                role="group"
                aria-roledescription="slide"
                aria-label={`${featuredIndex % featuredWorks.length + 1} of ${featuredWorks.length}: ${featuredWork.title}`}
              >
                <div className="hero-project-media">
                  {featuredWork.type === "website" ? (
                    featuredWork.previewSrc ? (
                      <img src={featuredWork.previewSrc} alt={`Screenshot preview of ${featuredWork.title}`} />
                    ) : (
                      <iframe
                        src={normalizeWebsiteUrl(featuredWork.siteUrl)}
                        title={`Live preview of ${featuredWork.title}`}
                        loading="lazy"
                        sandbox="allow-scripts"
                        referrerPolicy="no-referrer"
                        tabIndex={-1}
                      />
                    )
                  ) : featuredWork.type === "video" ? (
                    <video
                      src={featuredWork.src}
                      controls
                      muted
                      playsInline
                      preload="metadata"
                      aria-label={`Play ${featuredWork.title}`}
                    />
                  ) : (
                    <img src={featuredWork.src} alt={featuredWork.title} />
                  )}
                </div>
                <div className="hero-project-shade" />
                <div className="hero-project-info">
                  <span className="hero-project-label">FROM YOUR COLLECTION</span>
                  <strong>{featuredWork.title}</strong>
                  <span className="hero-project-details">
                    {featuredWork.category}{featuredWork.creator ? ` · Created by ${featuredWork.creator}` : ""}
                  </span>
                </div>
              </div>
              {featuredWorks.length > 1 && (
                <div className="hero-slide-controls" aria-label="Featured creation controls">
                  <span aria-live="polite">
                    {String(featuredIndex % featuredWorks.length + 1).padStart(2, "0")} / {String(featuredWorks.length).padStart(2, "0")}
                  </span>
                  <button
                    type="button"
                    aria-label="Previous featured creation"
                    onClick={() => setFeaturedIndex((index) => (index - 1 + featuredWorks.length) % featuredWorks.length)}
                  >
                    <ChevronLeft size={17} />
                  </button>
                  <button
                    type="button"
                    aria-label="Next featured creation"
                    onClick={() => setFeaturedIndex((index) => (index + 1) % featuredWorks.length)}
                  >
                    <ChevronRight size={17} />
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="hero-art-empty">
              <Leaf size={30} strokeWidth={1.5} aria-hidden="true" />
              <span>THE CREATIVE ARCHIVE</span>
              <strong>Your creations<br />will appear here.</strong>
              <button type="button" className="hero-empty-cta" onClick={openCreateModal}>
                <Plus size={15} /> Add a project
              </button>
            </div>
          )}
        </div>
        <div className="hero-index">SCROLL TO YOUR WORK <ArrowDown size={12} /></div>
      </section>

      <section className="work-section" id="work">
        <div className="section-heading">
          <div>
            <div className="eyebrow"><span className="eyebrow-dot" /> THE ARCHIVE</div>
            <h2>Selected <em>work</em><span className="work-count">{works.length.toString().padStart(2, "0")}</span></h2>
          </div>
          <button className="button button-outline desktop-add" onClick={openCreateModal}>
            <ImagePlus size={16} /> Share something you made <Plus size={15} />
          </button>
        </div>

        <div className="toolbar">
          <div className="filters" aria-label="Filter work by category">
            {categories.map((category) => (
              <button
                key={category}
                className={`filter-chip${activeFilter === category ? " is-active" : ""}`}
                onClick={() => setActiveFilter(category)}
              >
                {category}
              </button>
            ))}
          </div>
          <label className="search-field">
            <Search size={16} />
            <input
              type="search"
              placeholder="Find a project"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search projects"
            />
          </label>
          <div className="toolbar-tools">
            <div className="media-filters" aria-label="Filter by media type">
              {[
                { label: "All media", icon: null },
                { label: "Images", icon: <Images size={13} /> },
                { label: "Videos", icon: <Video size={13} /> },
                { label: "Websites", icon: <Globe2 size={13} /> },
              ].map(({ label, icon }) => (
                <button
                  key={label}
                  className={`media-chip${mediaFilter === label ? " is-active" : ""}`}
                  onClick={() => setMediaFilter(label)}
                  aria-pressed={mediaFilter === label}
                >
                  {icon}{label}
                </button>
              ))}
            </div>
            <label className="sort-field">
              <ArrowUpDown size={14} />
              <span className="visually-hidden">Sort projects</span>
              <select value={sortOrder} onChange={(event) => setSortOrder(event.target.value)}>
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="title">Title A–Z</option>
              </select>
            </label>
          </div>
        </div>

        {error && !isModalOpen && <p className="notice" role="alert">{error}</p>}

        {isLoading ? (
          <div className="loading-state"><LoaderCircle className="spin" size={22} /> Gathering the good stuff…</div>
        ) : visibleWorks.length ? (
          <div className="work-grid">
            {visibleWorks.map((work, index) => (
              <article className={`work-card ${work.size || "portrait"}${work.type === "video" ? " has-video" : ""}`} key={work.id}>
                <div className="work-image-wrap">
                  {work.type === "website" ? (
                    <div className="website-art" aria-label={`Website project: ${work.title}`}>
                      {work.previewSrc ? (
                        <img className="website-cover-image" src={work.previewSrc} alt={`Screenshot preview of ${work.title}`} loading="lazy" />
                      ) : normalizeWebsiteUrl(work.siteUrl) ? (
                        <iframe
                          className="website-live-preview"
                          src={normalizeWebsiteUrl(work.siteUrl)}
                          title={`Live preview of ${work.title}`}
                          loading="lazy"
                          sandbox="allow-scripts"
                          referrerPolicy="no-referrer"
                          tabIndex={-1}
                        />
                      ) : null}
                      {!work.previewSrc && !normalizeWebsiteUrl(work.siteUrl) && (
                        <>
                          <div className="website-browser-bar">
                            <span /><span /><span />
                            <small>Website preview</small>
                          </div>
                          <div className="website-browser-content">
                            <span>WEBSITE PROJECT</span>
                            <strong>{work.title}</strong>
                            <i /><i /><i />
                          </div>
                        </>
                      )}
                      {work.previewSrc && <span className="website-preview-caption">UPLOADED SITE SCREENSHOT</span>}
                      {!work.previewSrc && normalizeWebsiteUrl(work.siteUrl) && (
                        <span className="website-preview-caption">LIVE SITE PREVIEW</span>
                      )}
                    </div>
                  ) : work.type === "video" ? (
                    <video className="work-image" src={work.src} controls preload="metadata" aria-label={work.title} />
                  ) : (
                    <img className="work-image" src={work.src} alt={work.title} loading={index < 3 ? "eager" : "lazy"} />
                  )}
                  {work.type === "video" && <span className="media-badge"><Clapperboard size={13} /> FILM</span>}
                  {work.type === "website" && <span className="media-badge"><Globe2 size={13} /> WEBSITE</span>}
                  <div className="card-actions">
                    <button aria-label={`Edit ${work.title}`} onClick={() => openEditModal(work)}><Pencil size={15} /></button>
                    <button aria-label={`Delete ${work.title}`} onClick={() => handleDelete(work)}><X size={15} /></button>
                  </div>
                  {work.type === "website" && normalizeWebsiteUrl(work.siteUrl) ? (
                    <a
                      className="work-overlay website-open-overlay"
                      href={normalizeWebsiteUrl(work.siteUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Open ${work.title} in a new tab`}
                    >
                      <span>OPEN FULL SITE</span><ExternalLink size={16} />
                    </a>
                  ) : (
                    <button
                      className="work-overlay"
                      onClick={() => setViewingWork(work)}
                      aria-label={`View ${work.title} larger`}
                    >
                      <span>VIEW LARGER</span><ArrowRight size={16} />
                    </button>
                  )}
                </div>
                <div className="work-meta">
                  <div>
                    <h3>{work.title}</h3>
                    <p>{work.category}</p>
                    {work.creator && <p className="work-creator">Created by {work.creator}</p>}
                  </div>
                  <span className="work-year">{work.year}</span>
                </div>
                {work.description && <p className="work-description">{work.description}</p>}
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-icon">{works.length ? <Search size={21} /> : <ImagePlus size={21} />}</div>
            <h3>{works.length ? "No projects found" : "Your work, front and center."}</h3>
            <p>{works.length ? "Try a different search or filter—or add a new piece to your archive." : "Add your first image, video, or website to start your collection. Only your creations appear here."}</p>
            <button className="button button-dark" onClick={openCreateModal}><Plus size={16} /> Add a project</button>
          </div>
        )}

        <div className="archive-note">
          <span>THAT’S THE COLLECTION (FOR NOW)</span><span>MORE THINGS TAKING SHAPE <span className="note-spark">✳</span></span>
        </div>
      </section>

      <section className="about-section" id="about">
        <div className="about-number">A NOTE FROM THE MAKER <span>— 001</span></div>
        <div className="about-content">
          <h2>Good work takes<br />a little <em>looking.</em></h2>
          <p>This is a living collection of projects, images, films, and things made along the way. Each piece has a story; this is where they get to stay.</p>
          <a className="text-link" href="#contact">Have a good one in mind? <ArrowRight size={15} /></a>
        </div>
        <div className="about-mark" aria-hidden="true">f.</div>
      </section>

      <footer className="footer" id="contact">
        <div className="footer-top">
          <div><div className="eyebrow"><span className="eyebrow-dot" /> YOUR NEXT GOOD THING STARTS HERE</div><h2>Have something<br /><em>in mind?</em></h2></div>
          <a className="footer-contact" href="mailto:hello@fieldnotes.studio">Let’s make it happen <ArrowRight size={17} /></a>
        </div>
        <div className="footer-bottom">
          <a className="wordmark" href="#home"><span className="wordmark-icon"><Leaf size={17} strokeWidth={2} /></span><span>fieldnotes<span className="wordmark-period">.</span></span></a>
          <span>AN ONGOING COLLECTION · MADE WITH CARE</span>
          <a href="#home">BACK TO THE TOP ↑</a>
          <span>© {new Date().getFullYear()}</span>
        </div>
      </footer>

      {isModalOpen && (
        <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && closeModal()}>
          <section className="publish-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
            <div className="modal-header">
              <div><div className="eyebrow"><span className="eyebrow-dot" /> THE ARCHIVE</div><h2 id="modal-title">{editingId ? "Edit publication" : "Add to the collection"}</h2></div>
              <button className="modal-close" onClick={closeModal} aria-label="Close"><X size={19} /></button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="project-kind-selector" aria-label="Project type">
                <button type="button" className={`project-kind-option${projectKind === "media" ? " is-active" : ""}`} onClick={() => setProjectKind("media")} aria-pressed={projectKind === "media"}>
                  <Images size={15} /> Image or video
                </button>
                <button type="button" className={`project-kind-option${projectKind === "website" ? " is-active" : ""}`} onClick={() => setProjectKind("website")} aria-pressed={projectKind === "website"}>
                  <Globe2 size={15} /> Website
                </button>
              </div>
              {projectKind === "website" ? (
                <label className="form-field site-url-field">
                  <span>Website address <b>*</b></span>
                  <input
                    type="text"
                    inputMode="url"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    value={siteUrl}
                    onChange={(event) => setSiteUrl(event.target.value)}
                    onBlur={(event) => {
                      const normalized = normalizeWebsiteUrl(event.target.value);
                      if (normalized) setSiteUrl(normalized);
                    }}
                    placeholder="https://your-site.com"
                  />
                  <small>We’ll show a live preview on the project card and when opened.</small>
                </label>
              ) : null}
              {projectKind === "website" && (
                <div className="site-preview-panel">
                  <span className="site-preview-heading"><Globe2 size={14} /> LIVE WEBSITE PREVIEW</span>
                  {normalizeWebsiteUrl(siteUrl) ? (
                    <iframe
                      className="site-preview-frame"
                      src={normalizeWebsiteUrl(siteUrl)}
                      title={`Live preview of ${formTitle || "website"}`}
                      sandbox="allow-scripts"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="site-preview-empty">Enter a website address above to preview it here.</div>
                  )}
                  <small className="site-preview-hint">Some websites block embedded previews. Add a screenshot below if that happens.</small>
                  <label className="site-screenshot-upload">
                    {sitePreviewUrl ? (
                      <img src={sitePreviewUrl} alt="Uploaded website thumbnail preview" />
                    ) : (
                      <span className="site-screenshot-empty"><ImagePlus size={16} /> Add a screenshot for the gallery thumbnail (optional)</span>
                    )}
                    <input type="file" accept="image/*" onChange={handleSitePreviewChange} aria-label="Upload website screenshot" />
                  </label>
                  {sitePreviewUrl && (
                    <button
                      type="button"
                      className="remove-site-screenshot"
                      onClick={() => {
                        if (sitePreviewUrl.startsWith("blob:")) {
                          URL.revokeObjectURL(sitePreviewUrl);
                          objectUrlsRef.current.delete(sitePreviewUrl);
                        }
                        setSitePreviewUrl("");
                        setSelectedSitePreview(null);
                        setRemoveSitePreview(true);
                      }}
                    >
                      Remove screenshot
                    </button>
                  )}
                </div>
              )}
              {projectKind === "media" && (
                <button
                  className={`upload-zone${previewUrl ? " has-preview" : ""}`}
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    const file = event.dataTransfer.files?.[0];
                    if (file && fileInputRef.current) {
                      const transfer = new DataTransfer();
                      transfer.items.add(file);
                      fileInputRef.current.files = transfer.files;
                      fileInputRef.current.dispatchEvent(new Event("change", { bubbles: true }));
                    }
                  }}
                >
                  {previewUrl ? (
                    selectedFile?.type.startsWith("video/") ||
                    (!selectedFile && works.find((work) => work.id === editingId)?.type === "video") ? (
                      <video src={previewUrl} className="upload-preview" muted />
                    ) : (
                      <img src={previewUrl} className="upload-preview" alt="Selected publication preview" />
                    )
                  ) : (
                    <><span className="upload-icon"><Upload size={19} /></span><strong>Drop your work here, or browse</strong><span>Images and video · Up to the limits of your browser storage</span></>
                  )}
                  {previewUrl && <span className="replace-file"><ImagePlus size={14} /> {selectedFile ? "Change file" : "Replace media"}</span>}
                  <input ref={fileInputRef} className="visually-hidden" type="file" accept="image/*,video/*" onChange={handleFileChange} />
                </button>
              )}

              <label className="form-field">
                <span>Publication name <b>*</b></span>
                <input autoFocus required maxLength={80} value={formTitle} onChange={(event) => setFormTitle(event.target.value)} placeholder="Give this piece a name" />
              </label>
              <label className="form-field">
                <span>Creator name <small>OPTIONAL</small></span>
                <input maxLength={80} value={formCreator} onChange={(event) => setFormCreator(event.target.value)} placeholder="Name of the creator" />
              </label>
              <div className="form-row">
                <label className="form-field">
                  <span>Category</span>
                  <select
                    value={isCustomCategory ? "custom" : formCategory}
                    onChange={(event) => {
                      const custom = event.target.value === "custom";
                      setIsCustomCategory(custom);
                      setFormCategory(custom ? "" : event.target.value);
                    }}
                  >
                    {DEFAULT_CATEGORIES.map((item) => <option key={item}>{item}</option>)}
                    <option value="custom">Add a custom category…</option>
                  </select>
                </label>
                <label className="form-field">
                  <span>Year</span>
                  <input value={formYear} maxLength={4} inputMode="numeric" onChange={(event) => setFormYear(event.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="2025" />
                </label>
              </div>
              {isCustomCategory && (
                <label className="form-field">
                  <span>Custom category <b>*</b></span>
                  <input
                    required
                    maxLength={32}
                    value={formCategory}
                    onChange={(event) => setFormCategory(event.target.value)}
                    placeholder="e.g. Ceramics"
                  />
                </label>
              )}
              <label className="form-field">
                <span>A few words <small>OPTIONAL</small></span>
                <textarea rows={3} maxLength={240} value={formDescription} onChange={(event) => setFormDescription(event.target.value)} placeholder="A little context or a note about this project…" />
              </label>
              {error && <p className="form-error" role="alert">{error}</p>}
              <div className="modal-footer">
                <span><Check size={14} /> Saved privately in this browser</span>
                <button className="button button-dark" type="submit" disabled={isSaving}>
                  {isSaving ? <LoaderCircle className="spin" size={16} /> : editingId ? <Check size={16} /> : <Plus size={16} />}
                  {isSaving ? "Saving…" : editingId ? "Save changes" : "Publish to home"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {viewingWork && (
        <div
          className="lightbox-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setViewingWork(null);
          }}
        >
          <section className="lightbox" role="dialog" aria-modal="true" aria-label={`${viewingWork.title} preview`}>
            <div className="lightbox-header">
              <div>
                <h2>{viewingWork.title}</h2>
                <p>{viewingWork.category} · {viewingWork.year}</p>
                {viewingWork.creator && <p>Created by {viewingWork.creator}</p>}
              </div>
              <button className="modal-close" onClick={() => setViewingWork(null)} aria-label="Close preview"><X size={20} /></button>
            </div>
            {viewingWork.type === "website" ? (
              <>
                {normalizeWebsiteUrl(viewingWork.siteUrl) ? (
                  <iframe
                    className="lightbox-website"
                    src={normalizeWebsiteUrl(viewingWork.siteUrl)}
                    title={`${viewingWork.title} live website preview`}
                    sandbox="allow-scripts allow-forms"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="website-preview-error">This saved website address can’t be previewed.</div>
                )}
                <div className="lightbox-site-actions">
                  <span>Some sites block embedded previews.</span>
                  {normalizeWebsiteUrl(viewingWork.siteUrl) && (
                    <a href={normalizeWebsiteUrl(viewingWork.siteUrl)} target="_blank" rel="noopener noreferrer">
                      Open original site <ExternalLink size={14} />
                    </a>
                  )}
                </div>
              </>
            ) : viewingWork.type === "video" ? (
              <video className="lightbox-media" src={viewingWork.src} controls autoPlay aria-label={viewingWork.title} />
            ) : (
              <img className="lightbox-media" src={viewingWork.src} alt={viewingWork.title} />
            )}
            {viewingWork.description && <p className="lightbox-description">{viewingWork.description}</p>}
          </section>
        </div>
      )}
    </main>
  );
}

export default App;
