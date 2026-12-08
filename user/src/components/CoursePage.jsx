import { useState, useEffect } from 'react';

/**
 * Helper to check if a course has a paid price or is tagged as price: "none" / free.
 * When tagged "none" (or unset / 0 / "free"), the separate pricing & buying sidebar card is hidden.
 */
export function hasCoursePrice(course) {
  const raw = course?.price;
  if (raw === undefined || raw === null) return false;
  const normalized = typeof raw === 'string' ? raw.trim().toLowerCase() : raw;
  return (
    normalized !== '' &&
    normalized !== 'none' &&
    normalized !== 'free' &&
    normalized !== 0 &&
    normalized !== '0'
  );
}

/**
 * CoursePage — Dedicated detail/outline page for each course card.
 *
 * - Clicking a course card navigates here instead of directly to /practice.
 * - Shows contents, learning outcomes, modules & topics covered, reviews, and FAQs.
 * - If course.price is "none" (or unset/free), hides the separate pricing & buying card
 *   and displays a full-width course outline page.
 */
export default function CoursePage({ category, onBack, onStartTopic, onOpenNotes }) {
  const [activeTab, setActiveTab] = useState('overview');
  const [expandedTopics, setExpandedTopics] = useState({});
  const [openFaq, setOpenFaq] = useState(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [category?.category]);

  if (!category) return null;

  const topics = category.topics || [];
  const modules = category.modules && category.modules.length > 0 ? category.modules : topics;
  const reviews = category.reviews || [];
  const showPricingCard = hasCoursePrice(category);

  const totalQuestions = topics.reduce((sum, t) => sum + (t.questions?.length || 0), 0);
  const totalMaterials = topics.reduce((sum, t) => sum + (t.materials?.length || 0), 0);

  // Learning outcomes: prefer explicit course learningOutcomes, else derive from topic summaries
  const derivedOutcomes = topics
    .filter((t) => t.summary)
    .map((t) => t.summary)
    .slice(0, 6);

  const explicitOutcomes = Array.isArray(category.learningOutcomes) ? category.learningOutcomes : [];
  const learningPoints = explicitOutcomes.length > 0 ? explicitOutcomes : derivedOutcomes;

  const toggleModule = (modId) => {
    setExpandedTopics((prev) => ({
      ...prev,
      [modId]: !prev[modId]
    }));
  };

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'curriculum', label: `Modules & Topics (${modules.length})` },
    { id: 'outcomes', label: 'Learning Outcomes' },
    { id: 'reviews', label: `Reviews (${reviews.length})` },
    { id: 'faqs', label: 'FAQs' }
  ];

  const faqs = category.faqs?.length
    ? category.faqs
    : [
        {
          q: 'Who is this course for?',
          a: `This course outline is structured for anyone looking to master ${category.category}, from core concepts to practical problem-solving.`
        },
        {
          q: 'What is included in each module?',
          a: 'Each module covers focused topics, practice questions with step-by-step explanations, and attached reference PDFs where available.'
        },
        {
          q: 'How do I start practicing a topic?',
          a: 'Select any module or topic from the outline below to jump straight into its practice questions or study notes.'
        }
      ];

  const handleStartFirstTopic = () => {
    if (topics.length > 0) {
      onStartTopic(topics[0]);
    }
  };

  const renderLearningOutcomes = () => (
    <section className="cp-learn-section">
      <h2 className="cp-section-title">Learning Outcomes</h2>
      {learningPoints.length > 0 ? (
        <div className="cp-learn-grid">
          {learningPoints.map((point, idx) => (
            <div key={idx} className="cp-learn-item">
              <span>{point}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="cp-empty-note">
          Learning outcomes will appear here once defined on this course or its topics.
        </div>
      )}
    </section>
  );

  const renderContentsSection = () => (
    <section className="cp-desc-section">
      <h2 className="cp-section-title">Course Contents</h2>
      <p className="cp-desc-text">
        {category.description ||
          `This ${category.category} outline organizes ${modules.length} module${modules.length === 1 ? '' : 's'} covering ${topics.length} topic${topics.length === 1 ? '' : 's'}, ${totalQuestions} practice question${totalQuestions === 1 ? '' : 's'}, and ${totalMaterials} reference document${totalMaterials === 1 ? '' : 's'}.`}
      </p>
    </section>
  );

  const renderModulesSection = () => (
    <section className="cp-curriculum-section">
      <h2 className="cp-section-title">Modules &amp; Topics Covered</h2>
      <p className="cp-curriculum-summary">
        {modules.length} module{modules.length === 1 ? '' : 's'} • {topics.length} topic{topics.length === 1 ? '' : 's'} •{' '}
        {totalQuestions} question{totalQuestions === 1 ? '' : 's'} • {totalMaterials} study material{totalMaterials === 1 ? '' : 's'}
      </p>

      {modules.length === 0 ? (
        <div className="cp-empty-note">
          No modules or topics have been added to this course yet.
        </div>
      ) : (
        <div className="cp-curriculum-list">
          {modules.map((mod, idx) => {
            const modId = mod.id || `mod-${idx}`;
            const coveredTopics = Array.isArray(mod.topics) ? mod.topics : [];
            const qCount = mod.questions?.length || 0;
            const matCount = mod.materials?.length || 0;

            return (
              <div key={modId} className="cp-curriculum-item">
                <button
                  type="button"
                  className="cp-curriculum-header"
                  onClick={() => toggleModule(modId)}
                >
                  <div className="cp-curr-left">
                    <span className="cp-curr-arrow">
                      {expandedTopics[modId] ? '▾' : '▸'}
                    </span>
                    <span className="cp-curr-num">{idx + 1}.</span>
                    <span className="cp-curr-title">{mod.title}</span>
                  </div>
                  <div className="cp-curr-right">
                    {coveredTopics.length > 0 && (
                      <span className="cp-curr-count">
                        {coveredTopics.length} topic{coveredTopics.length === 1 ? '' : 's'}
                      </span>
                    )}
                    <span className="cp-curr-count">
                      {qCount} question{qCount === 1 ? '' : 's'}
                    </span>
                    {matCount > 0 && (
                      <span className="cp-curr-mat-badge">
                        {matCount} PDF{matCount > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                </button>

                {expandedTopics[modId] && (
                  <div className="cp-curriculum-body">
                    {mod.summary && <p className="cp-curr-summary">{mod.summary}</p>}

                    {coveredTopics.length > 0 && (
                      <div className="cp-curr-questions-preview" style={{ marginBottom: 12 }}>
                        {coveredTopics.map((sub, subIdx) => (
                          <div key={sub.id || subIdx} className="cp-curr-q-row">
                            <span className="cp-curr-q-text">
                              {typeof sub === 'string' ? sub : sub.title}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="cp-curr-actions">
                      {mod.questions !== undefined && (
                        <button
                          type="button"
                          className="cp-curr-start-btn"
                          onClick={() => onStartTopic(mod)}
                        >
                          Open Topic Practice
                        </button>
                      )}
                      {matCount > 0 && onOpenNotes && (
                        <button
                          type="button"
                          className="pioneer-btn-sm-ghost"
                          onClick={() => onOpenNotes(mod)}
                        >
                          View {matCount} PDF{matCount > 1 ? 's' : ''}
                        </button>
                      )}
                    </div>

                    {mod.questions?.length > 0 && (
                      <div className="cp-curr-questions-preview">
                        {mod.questions.slice(0, 3).map((q, qIdx) => (
                          <div key={q.id} className="cp-curr-q-row">
                            <span className="cp-curr-q-text">
                              Q{q.qNumber || qIdx + 1}:{' '}
                              {q.questionText.length > 90
                                ? q.questionText.substring(0, 90) + '…'
                                : q.questionText}
                            </span>
                            {q.difficulty && (
                              <span className={`cp-curr-q-diff ${q.difficulty.toLowerCase()}`}>
                                {q.difficulty}
                              </span>
                            )}
                          </div>
                        ))}
                        {mod.questions.length > 3 && (
                          <div className="cp-curr-q-more">
                            + {mod.questions.length - 3} more questions
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );

  const renderReviewsSection = () => (
    <section className="cp-reviews-section">
      <h2 className="cp-section-title">Student Reviews</h2>
      {reviews.length === 0 ? (
        <div className="cp-empty-note">
          No reviews yet for this course.
        </div>
      ) : (
        <div className="cp-reviews-grid">
          {reviews.map((rev, idx) => (
            <div key={rev.id || idx} className="cp-review-card">
              <div className="cp-review-head">
                <span className="cp-review-author">{rev.author || 'Learner'}</span>
                {rev.rating !== undefined && (
                  <span className="cp-review-rating">{rev.rating} / 5</span>
                )}
              </div>
              <p className="cp-review-text">{rev.comment}</p>
              {(rev.role || rev.date) && (
                <span className="cp-review-meta">
                  {[rev.role, rev.date].filter(Boolean).join(' • ')}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );

  return (
    <div className="cp-root">
      {/* Top: Back link */}
      <div className="cp-container">
        <button type="button" className="cp-back-link" onClick={onBack}>
          ‹ SEE ALL COURSES
        </button>
      </div>

      {/* Hero Section */}
      <div className="cp-hero-section">
        <div className="cp-container cp-hero-grid">
          <div className="cp-hero-left">
            <h1 className="cp-hero-title">{category.category}</h1>
            <p className="cp-hero-desc">
              {category.description ||
                `Structured course outline covering ${modules.length} module${modules.length === 1 ? '' : 's'}, ${topics.length} topic${topics.length === 1 ? '' : 's'}, and ${totalQuestions} practice question${totalQuestions === 1 ? '' : 's'}.`}
            </p>

            <div className="cp-stats-row">
              <span className="cp-stat-pill">{modules.length} Modules</span>
              <span className="cp-stat-pill">{topics.length} Topics</span>
              <span className="cp-stat-pill">{totalQuestions} Questions</span>
              {totalMaterials > 0 && (
                <span className="cp-stat-pill">{totalMaterials} PDFs</span>
              )}
            </div>

            <div className="cp-meta-row">
              <span className="cp-meta-info">
                Instructor: <strong>{category.instructor || 'Pioneer Educators'}</strong>
              </span>
              {reviews.length > 0 && (
                <>
                  <span className="cp-meta-sep">|</span>
                  <span className="cp-meta-info">
                    <strong>{reviews.length}</strong> Review{reviews.length === 1 ? '' : 's'}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="cp-hero-right">
            <div className="cp-thumbnail">
              <div className="cp-thumb-title">{category.category}</div>
              {topics.length > 0 && (
                <button
                  type="button"
                  className="cp-play-btn"
                  onClick={handleStartFirstTopic}
                  aria-label={`Start ${category.category}`}
                />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content (+ Optional Pricing Sidebar only when price is NOT "none") */}
      <div className={`cp-container cp-main-grid ${showPricingCard ? '' : 'cp-main-grid--full'}`}>
        <div className="cp-main-content">
          <nav className="cp-tab-nav">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`cp-tab-btn ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          {/* Overview Tab: Full course outline (Learning Outcomes + Contents + Modules & Topics + Reviews) */}
          {activeTab === 'overview' && (
            <div className="cp-tab-content">
              {renderLearningOutcomes()}
              {renderContentsSection()}
              {renderModulesSection()}
              {renderReviewsSection()}
            </div>
          )}

          {/* Modules & Topics Tab */}
          {activeTab === 'curriculum' && (
            <div className="cp-tab-content">{renderModulesSection()}</div>
          )}

          {/* Learning Outcomes Tab */}
          {activeTab === 'outcomes' && (
            <div className="cp-tab-content">{renderLearningOutcomes()}</div>
          )}

          {/* Reviews Tab */}
          {activeTab === 'reviews' && (
            <div className="cp-tab-content">{renderReviewsSection()}</div>
          )}

          {/* FAQs Tab */}
          {activeTab === 'faqs' && (
            <div className="cp-tab-content">
              <section className="cp-faq-section">
                <h2 className="cp-section-title">Frequently Asked Questions</h2>
                <div className="cp-faq-list">
                  {faqs.map((faq, idx) => (
                    <div key={idx} className="cp-faq-item">
                      <button
                        type="button"
                        className={`cp-faq-question ${openFaq === idx ? 'open' : ''}`}
                        onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                      >
                        <span>{faq.q}</span>
                        <span className="cp-faq-toggle">{openFaq === idx ? '−' : '+'}</span>
                      </button>
                      {openFaq === idx && (
                        <div className="cp-faq-answer">
                          <p>{faq.a}</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </div>

        {/* Right Sidebar: Pricing & Buying card ONLY rendered when price is set and NOT "none" */}
        {showPricingCard && (
          <aside className="cp-sidebar">
            <div className="cp-sidebar-card">
              <div className="cp-price-row">
                <span className="cp-price-amount">
                  {typeof category.price === 'number' ? `₹${category.price}` : category.price}
                </span>
                <span className="cp-price-tag">Full Course Access</span>
              </div>

              <p className="cp-sidebar-desc">
                Includes {modules.length} module{modules.length === 1 ? '' : 's'}, {topics.length} topic{topics.length === 1 ? '' : 's'}, and{' '}
                <strong>{totalQuestions}</strong> practice questions.
              </p>

              <button
                type="button"
                className="cp-sidebar-cta"
                onClick={handleStartFirstTopic}
                disabled={topics.length === 0}
              >
                BUY &amp; ENROLL NOW
              </button>

              {topics.length > 0 && (
                <>
                  <div className="cp-sidebar-divider">
                    <span>or</span>
                  </div>
                  <button
                    type="button"
                    className="cp-sidebar-secondary-cta"
                    onClick={() => (onOpenNotes ? onOpenNotes(topics[0]) : handleStartFirstTopic())}
                  >
                    PREVIEW STUDY MATERIALS
                  </button>
                </>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
