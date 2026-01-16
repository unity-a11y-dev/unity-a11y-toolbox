// Helper to escape HTML/CSV
function esc(s) {
  if (!s) return '';
  return (s + '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
}

function escCsv(s) {
  if (!s) return '';
  let v = (s + '').replace(/"/g, '""');
  if (/[",\n]/.test(v)) v = `"${v}"`;
  return v;
}

function countSyllables(word) {
  const w = String(word || '')
    .toLowerCase()
    .replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '')
    .replace(/^y/, '');
  const matches = w.match(/[aeiouy]{1,2}/g);
  return matches ? matches.length : 1;
}

// Calculate Flesch-Kincaid grade level for arbitrary text
function calculateFleschKincaid(text) {
  const sentences = text.split(/[.!?]+/).filter(Boolean);
  const words = text.match(/\b\w+\b/g) || [];
  const syllables = words.reduce((sum, w) => sum + countSyllables(w), 0);
  const numSentences = Math.max(sentences.length, 1);
  const numWords = Math.max(words.length, 1);
  let grade = 0.39 * (numWords / numSentences) + 11.8 * (syllables / numWords) - 15.59;
  return Math.round(grade * 10) / 10;
}

function buildReadabilityRecommendations(text, currentGrade, targetGrade = 6) {
  const trimmed = String(text || '').replace(/\s+/g, ' ').trim();
  const limited = trimmed.length > 20000 ? trimmed.slice(0, 20000) : trimmed;

  const sentences = limited
    .split(/[.!?]+/)
    .map(s => s.trim())
    .filter(Boolean);
  const words = limited.match(/\b[\w']+\b/g) || [];

  const sentenceWordCounts = sentences.map(s => ({
    sentence: s,
    words: (s.match(/\b[\w']+\b/g) || []).length
  }));

  const totalWords = words.length;
  const totalSentences = Math.max(sentences.length, 1);
  const avgWordsPerSentence = totalWords ? (totalWords / totalSentences) : 0;

  const complexWords = words
    .map(w => w.replace(/[^a-zA-Z']/g, ''))
    .filter(Boolean)
    .map(w => w.toLowerCase())
    .filter(w => w.length > 2)
    .filter(w => countSyllables(w) >= 3);
  const complexWordRatio = totalWords ? (complexWords.length / totalWords) : 0;

  const complexFreq = new Map();
  for (const w of complexWords) complexFreq.set(w, (complexFreq.get(w) || 0) + 1);
  const topComplexWords = Array.from(complexFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([w, n]) => ({ word: w, count: n }));

  const longestSentences = sentenceWordCounts
    .slice()
    .sort((a, b) => b.words - a.words)
    .slice(0, 5)
    .filter(s => s.words >= 20);

  const recommendations = [];
  if (Number.isFinite(currentGrade) && currentGrade > targetGrade) {
    recommendations.push(`Target grade ${targetGrade}: reduce by about ${(currentGrade - targetGrade).toFixed(1)} grade level(s).`);
  }
  if (avgWordsPerSentence > 15) {
    recommendations.push(`Shorten sentences (average is ${avgWordsPerSentence.toFixed(1)} words/sentence). Aim for ~12–15.`);
  } else {
    recommendations.push('Keep sentences short (aim for ~12–15 words/sentence).');
  }
  if (complexWordRatio > 0.12) {
    recommendations.push(`Replace complex words (3+ syllables). About ${(complexWordRatio * 100).toFixed(1)}% of words are complex.`);
  } else {
    recommendations.push('Use simpler words when possible (avoid 3+ syllable words).');
  }
  recommendations.push('Use active voice and prefer common verbs over nominalizations (e.g., “use” vs “utilization”).');
  recommendations.push('Remove extra qualifiers and long prepositional phrases (e.g., “in order to” → “to”).');
  recommendations.push('Use bullets and headings to break dense paragraphs.');

  return {
    totalWords,
    totalSentences: sentences.length,
    avgWordsPerSentence,
    complexWordRatio,
    topComplexWords,
    longestSentences,
    recommendations
  };
}

// Wait for DOM to be fully loaded
document.addEventListener('DOMContentLoaded', function() {
  console.log('Popup loaded, initializing event listeners...');
  
  // Test if elements exist
  const reviewIssuesBtn = document.getElementById('reviewIssues');
  const resultsDiv = document.getElementById('results');
  
  if (!reviewIssuesBtn) {
    console.error('reviewIssues button not found!');
    return;
  }
  if (!resultsDiv) {
    console.error('results div not found!');
    return;
  }
  
  console.log('Elements found, setting up event listeners...');

  // --- Review Issues ---
  document.getElementById('reviewIssues').onclick = () => {
  // Clear previous results
  document.getElementById('results').innerHTML = 'Analyzing page for accessibility issues...';
  
  chrome.tabs.query({active: true, currentWindow: true}, tabs => {
    if (!tabs[0]) {
      document.getElementById('results').innerHTML = 'Error: No active tab found.';
      return;
    }
    
    chrome.scripting.executeScript({
      target: {tabId: tabs[0].id},
      func: () => {
        // Helper function for escaping HTML (needed inside content script)
        function esc(s) {
          if (!s) return '';
          return (s + '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
        }
        
        // Inject badge/highlight CSS if not present
        if (!document.getElementById('a11y-highlight-style')) {
          const style = document.createElement('style');
          style.id = 'a11y-highlight-style';
          style.textContent = `
            .a11y-highlight-badge {
              position: absolute;
              z-index: 99999;
              background: #ba5803;
              color: #fff;
              font-weight: bold;
              border-radius: 50%;
              width: 1.7em;
              height: 1.7em;
              display: flex;
              align-items: center;
              justify-content: center;
              font-size: 1em;
              box-shadow: 0 2px 8px #00214dcc;
              border: 2px solid #fff;
              pointer-events: none;
            }
            .a11y-highlight-outline {
              outline: 3px solid #ba5803 !important;
              outline-offset: 2px !important;
            }
            .a11y-highlight-focus {
              box-shadow: 0 0 0 4px #ffd700 !important;
              transition: box-shadow 0.2s;
            }
          `;
          document.head.appendChild(style);
        }
        // Remove old highlights
        document.querySelectorAll('.a11y-highlight-badge').forEach(e => e.remove());
        document.querySelectorAll('.a11y-highlight-outline').forEach(e => e.classList.remove('a11y-highlight-outline'));
        document.querySelectorAll('[data-a11y-issue-id]').forEach(e => e.removeAttribute('data-a11y-issue-id'));
        document.querySelectorAll('[data-a11y-issue-ids]').forEach(e => e.removeAttribute('data-a11y-issue-ids'));

        function logIssue(obj, node) {
          obj.id = issueNum;
          issues.push(obj);
          if (node && node.getBoundingClientRect) {
            const rect = node.getBoundingClientRect();
            const badge = document.createElement('div');
            badge.className = 'a11y-highlight-badge';
            badge.textContent = issueNum;
            badge.style.top = (window.scrollY + rect.top) + 'px';
            badge.style.left = (window.scrollX + rect.left) + 'px';
            badge.setAttribute('aria-label', `Accessibility issue number ${issueNum}`);
            badge.setAttribute('role', 'note');
            document.body.appendChild(badge);
            node.classList.add('a11y-highlight-outline');
            const prev = node.getAttribute('data-a11y-issue-ids');
            node.setAttribute('data-a11y-issue-ids', prev ? (prev + ' ' + issueNum) : String(issueNum));
            if (!node.hasAttribute('data-a11y-issue-id')) node.setAttribute('data-a11y-issue-id', issueNum);
          }
          issueNum++;
        }

        const container = document.body;
        const issues = [];
        let issueNum = 1;

        // Ambiguous link text, empty links, etc.
        container.querySelectorAll('a').forEach(a => {
          if (a.closest('#a11y-panel')) return;
          const txt = (a.innerText||'').trim().toLowerCase();
          if (['click here','here','learn more','more','read more','details','this page'].includes(txt)) {
            logIssue({
              violation: 'Ambiguous link text',
              snippet: a.outerHTML.slice(0,120),
              wcag: '2.4.4 Link Purpose (In Context)',
              fix: 'Replace with descriptive link text'
            }, a);
          }
          if (!a.innerText.trim() && !a.querySelector('img')) {
            logIssue({
              violation: 'Empty link',
              snippet: a.outerHTML.slice(0,120),
              wcag: '2.4.4 Link Purpose (In Context)',
              fix: 'Provide meaningful link text or remove the link'
            }, a);
          }
          if (/^(https?:\/\/|www\.)[^\s]+$/.test((a.innerText||'').trim())) {
            logIssue({
              violation: 'Link not human readable',
              snippet: a.outerHTML.slice(0,120),
              wcag: '2.4.4 Link Purpose (In Context)',
              fix: 'Replace link text with meaningful description'
            }, a);
          }
        });

        // Form controls missing labels, required fields not marked
        container.querySelectorAll('input,select,textarea').forEach(el => {
          if (el.closest('#a11y-panel')) return;
          let label;
          if (el.id) label = container.querySelector(`label[for="${el.id}"]`);
          if (!label && !el.closest('label') && !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby')) {
            logIssue({
              violation: 'Form control missing label',
              snippet: el.outerHTML.slice(0,120),
              wcag: '1.3.1 Info and Relationships',
              fix: 'Add a visible <label>, aria-label, or aria-labelledby'
            }, el);
          }
          if (label && /\*/.test(label.innerText) && !el.required && el.getAttribute('aria-required')!=='true') {
            logIssue({
              violation: 'Required field (*) not marked with required attribute',
              snippet: el.outerHTML.slice(0,120),
              wcag: '3.3.2 Labels or Instructions',
              fix: 'Add required or aria-required="true"'
            }, el);
          }
        });

        // Tables missing <th>
        container.querySelectorAll('table').forEach(tbl => {
          if (tbl.closest('#a11y-panel')) return;
          if (!tbl.querySelector('th')) {
            logIssue({
              violation: 'Table missing header cells (<th>)',
              snippet: tbl.outerHTML.slice(0,120),
              wcag: '1.3.1 Info and Relationships',
              fix: 'Add <th> elements for headers'
            }, tbl);
          }
        });

        // Empty headings
        container.querySelectorAll('h1,h2,h3,h4,h5,h6').forEach(h => {
          if (h.closest('#a11y-panel')) return;
          if (!h.innerText.trim()) {
            logIssue({
              violation: 'Empty heading',
              snippet: h.outerHTML.slice(0,120),
              wcag: '1.3.1 Info and Relationships',
              fix: 'Add heading text or remove empty heading'
            }, h);
          }
        });

        // Lists without <li>
        container.querySelectorAll('ul,ol').forEach(list => {
          if (list.closest('#a11y-panel')) return;
          if (!list.querySelector('li')) {
            logIssue({
              violation: 'List missing <li> elements',
              snippet: list.outerHTML.slice(0,120),
              wcag: '1.3.1 Info and Relationships',
              fix: 'Use only <li> elements inside lists'
            }, list);
          }
        });

        window.__A11Y_TOOLBOX_RESULTS = issues;

        if (!issues.length) {
          return '<span class="a11y-issue-type">No issues found on this page!</span>';
        }
        return '<ul class="a11y-issue-list">' + issues.map(issue => `
          <li>
            <button type="button" class="a11y-popup-badge a11y-issue-jump" data-issue-id="${issue.id}"
              aria-label="Jump to issue ${issue.id}">${issue.id}</button>
            <span class="a11y-issue-type">${esc(issue.violation)}</span><br>
            <span class="a11y-issue-snippet">${esc(issue.snippet)}</span>
            <span class="a11y-issue-wcag">WCAG: ${issue.wcag}</span>
          </li>
        `).join('') + '</ul>';
      }
    }, results => {
      if (chrome.runtime.lastError) {
        document.getElementById('results').innerHTML = `Error: ${chrome.runtime.lastError.message}`;
        return;
      }
      
      if (!results || !results[0]) {
        document.getElementById('results').innerHTML = 'Error: No results returned from content script.';
        return;
      }
      
      if (results[0].result) {
        document.getElementById('results').innerHTML = results[0].result;
      } else {
        document.getElementById('results').innerHTML = 'Error: Content script returned no data.';
      }
    });
  });
};

  // --- Popup: Focus/scroll to issue when number clicked ---
  document.getElementById('results').addEventListener('click', e => {
  const btn = e.target.closest && e.target.closest('.a11y-issue-jump');
  if (btn) {
    const issueId = btn.getAttribute('data-issue-id');
    chrome.tabs.query({active: true, currentWindow: true}, tabs => {
      if (!tabs || !tabs[0]) return;
      chrome.scripting.executeScript({
        target: {tabId: tabs[0].id},
        args: [issueId],
        func: id => {
          const el = document.querySelector(`[data-a11y-issue-id="${id}"], [data-a11y-issue-ids~="${id}"]`);
          if (el) {
            el.scrollIntoView({behavior: 'smooth', block: 'center'});
            // Make non-focusable elements programmatically focusable.
            const hadTabindex = el.hasAttribute('tabindex');
            const prevTabindex = el.getAttribute('tabindex');
            if (!hadTabindex) el.setAttribute('tabindex', '-1');
            if (typeof el.focus === 'function') el.focus({preventScroll: true});
            el.classList.add('a11y-highlight-focus');
            setTimeout(() => {
              el.classList.remove('a11y-highlight-focus');
              if (!hadTabindex) el.removeAttribute('tabindex');
              else if (prevTabindex !== null) el.setAttribute('tabindex', prevTabindex);
            }, 1200);
          }
        }
      });
    });
  }
});

  // --- Review Images ---
  document.getElementById('reviewImages').onclick = () => {
  chrome.tabs.query({active: true, currentWindow: true}, tabs => {
    chrome.scripting.executeScript({
      target: {tabId: tabs[0].id},
      func: () => {
        function esc(s) {
          if (!s) return '';
          return (s + '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
        }
        const container = document.body;
        const rows = [];
        container.querySelectorAll('img').forEach(img => {
          if (img.closest('#a11y-panel')) return;
          const alt = img.getAttribute('alt');
          const altClass = !img.hasAttribute('alt')
            ? 'a11y-img-alt-missing'
            : (alt === '' ? 'a11y-img-alt-missing' : 'a11y-img-alt-present');
          const altText = !img.hasAttribute('alt')
            ? 'Missing alt attribute'
            : (alt === '' ? 'Image is decorative' : esc(alt));
          rows.push(`<tr>
            <td class="a11y-img-src">${esc(img.src||'[no src]')}</td>
            <td class="${altClass}">${altText}</td>
          </tr>`);
        });
        if (!rows.length) return '<em>No images found on this page.</em>';
        return `<table class="a11y-img-table">
          <tr><th>Image Src</th><th>Alt Text</th></tr>${rows.join('')}
        </table>`;
      }
    }, results => {
      document.getElementById('results').innerHTML = results[0].result;
    });
  });
};

  // --- Export Image List as CSV ---
  document.getElementById('exportImageList').onclick = () => {
  chrome.tabs.query({active: true, currentWindow: true}, tabs => {
    chrome.scripting.executeScript({
      target: {tabId: tabs[0].id},
      func: () => {
        function escCsv(s) {
          if (!s) return '';
          let v = (s + '').replace(/"/g, '""');
          if (/[",\n]/.test(v)) v = `"${v}"`;
          return v;
        }
        
        const container = document.body;
        const images = [];
        container.querySelectorAll('img').forEach(img => {
          if (img.closest('#a11y-panel')) return;
          const alt = img.getAttribute('alt');
          const altStatus = !img.hasAttribute('alt')
            ? 'Missing alt attribute'
            : (alt === '' ? 'Decorative image' : alt);
          images.push({
            src: img.src || '[no src]',
            alt: altStatus
          });
        });
        return {
          images,
          url: window.location.href,
          title: document.title?.trim() || null
        };
      }
    }, results => {
      const data = results[0].result;
      let csv = "Image Source,Alt Text Status\n";
      if (!data.images.length) {
        csv += "No images found,\n";
      } else {
        for (const img of data.images) {
          csv += [
            escCsv(img.src),
            escCsv(img.alt)
          ].join(',') + "\n";
        }
      }

      let title = data.title ? data.title.replace(/[^a-zA-Z0-9-_]+/g, '-').replace(/^-+|-+$/g, '') : 'unknown-title';
      const today = new Date();
      const mm = String(today.getMonth()+1).padStart(2,'0');
      const dd = String(today.getDate()).padStart(2,'0');
      const yyyy = today.getFullYear();
      const filename = `images-${title}-${mm}-${dd}-${yyyy}.csv`;

      const blob = new Blob([csv], {type:"text/csv"});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  });
};

  // --- Export as CSV ---
  document.getElementById('exportReport').onclick = () => {
  chrome.tabs.query({active: true, currentWindow: true}, tabs => {
    chrome.scripting.executeScript({
      target: {tabId: tabs[0].id},
      func: () => {
        return {
          issues: window.__A11Y_TOOLBOX_RESULTS || [],
          url: window.location.href,
          title: document.title?.trim() || null
        };
      }
    }, results => {
      const data = results[0].result;
      let csv = "ID,URL,Violation,Code Snippet,WCAG Success Criteria,Recommended Fix\n";
      if (!data.issues.length) {
        csv += "No issues found.,,,,,\n";
      } else {
        for (const row of data.issues) {
          csv += [
            escCsv(row.id),
            escCsv(data.url),
            escCsv(row.violation),
            escCsv(row.snippet),
            escCsv(row.wcag),
            escCsv(row.fix)
          ].join(',') + "\n";
        }
      }

      let title = data.title ? data.title.replace(/[^a-zA-Z0-9-_]+/g, '-').replace(/^-+|-+$/g, '') : 'unknown-title';
      const today = new Date();
      const mm = String(today.getMonth()+1).padStart(2,'0');
      const dd = String(today.getDate()).padStart(2,'0');
      const yyyy = today.getFullYear();
      const filename = `${title}-${mm}-${dd}-${yyyy}.csv`;

      const blob = new Blob([csv], {type:"text/csv"});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  });
};

  // --- Clear Highlights ---
  document.getElementById('clearHighlights').onclick = () => {
  chrome.tabs.query({active: true, currentWindow: true}, tabs => {
    chrome.scripting.executeScript({
      target: {tabId: tabs[0].id},
      func: () => {
        document.querySelectorAll('.a11y-highlight-badge').forEach(el => el.remove());
        document.querySelectorAll('.a11y-highlight-outline').forEach(el => el.classList.remove('a11y-highlight-outline'));
        document.querySelectorAll('[data-a11y-issue-id]').forEach(el => el.removeAttribute('data-a11y-issue-id'));
      }
    });
  });
};

  // --- Review Page Headings (h1-h6 only, includes sr-only) ---
  document.getElementById('reviewHeadings').onclick = () => {
  chrome.tabs.query({active: true, currentWindow: true}, tabs => {
    chrome.scripting.executeScript({
      target: {tabId: tabs[0].id},
      func: () => {
        const container = document.body;
        const headings = Array.from(container.querySelectorAll('h1,h2,h3,h4,h5,h6'))
          .filter(h => !h.closest('#a11y-panel'));
        if (!headings.length) return '<em>No headings (&lt;h1&gt;-&lt;h6&gt;) found on this page.</em>';

        let html = `<table class="heading-list-table"><tr><th>Level</th><th>Text</th></tr>`;
        const list = [];
        headings.forEach(h => {
          const text = (h.innerText||'').trim();
          const level = (h.tagName==='H1' && h.classList.contains('sr-only'))
            ? 'h1 hidden'
            : h.tagName.toLowerCase();
          const empty = !text;
          list.push({level, text, empty});
          html += `<tr>
            <td>${level}</td>
            <td${empty?' class="heading-list-empty"':''}>${empty?'(Empty Heading)':text}</td>
          </tr>`;
        });
        html += `</table>`;
        window.__A11Y_TOOLBOX_HEADINGS = list;
        return html;
      }
    }, results => {
      document.getElementById('results').innerHTML = results[0].result;
    });
  });
};

  // --- Export Heading List as CSV (h1-h6 only, includes sr-only) ---
  document.getElementById('exportHeadingsList').onclick = () => {
  chrome.tabs.query({active: true, currentWindow: true}, tabs => {
    chrome.scripting.executeScript({
      target: {tabId: tabs[0].id},
      func: () => {
        const container = document.body;
        const headings = Array.from(container.querySelectorAll('h1,h2,h3,h4,h5,h6'))
          .filter(h => !h.closest('#a11y-panel'))
          .map(h => {
          const text = (h.innerText||'').trim();
          const level = (h.tagName==='H1' && h.classList.contains('sr-only'))
            ? 'h1 hidden'
            : h.tagName.toLowerCase();
          return { level, text, empty: !text };
        });
        const pageTitle = document.title?.trim() || null;
        return {headings, pageTitle};
      }
    }, results => {
      const {headings, pageTitle} = results[0].result;
      let csv = 'Level,Heading Text,Empty?\n';
      if (!headings.length) {
        csv += 'No headings found,,\n';
      } else {
        headings.forEach(r => {
          csv += [
            r.level,
            `"${r.text.replace(/"/g,'""')}"`,
            r.empty?'Yes':''
          ].join(',') + '\n';
        });
      }
      const title = pageTitle
        ? pageTitle.replace(/[^a-zA-Z0-9-_]+/g,'-')
        : 'unknown-title';
      const today = new Date();
      const mm = String(today.getMonth()+1).padStart(2,'0');
      const dd = String(today.getDate()).padStart(2,'0');
      const yyyy = today.getFullYear();
      const filename = `headings-${title}-${mm}-${dd}-${yyyy}.csv`;

      const blob = new Blob([csv], {type:'text/csv'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  });
};

  // --- Flesch-Kincaid Reading Grade Level & Simplify Content ---
  document.getElementById('checkReadability').onclick = () => {
  chrome.tabs.query({active: true, currentWindow: true}, tabs => {
    chrome.scripting.executeScript({
      target: {tabId: tabs[0].id},
      func: () => {
        // extract visible text
        function getVisibleText(el) {
          if (!el) return '';
          let walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null, false);
          let text = '', node;
          while ((node = walker.nextNode())) {
            if (!node.parentElement || window.getComputedStyle(node.parentElement).display === 'none') continue;
            if (node.parentElement.closest('#a11y-panel')) continue;
            text += node.nodeValue + ' ';
          }
          return text.replace(/\s+/g, ' ').trim();
        }
        const text = getVisibleText(document.body);

        return { text, title: document.title?.trim() || null };
      }
    }, (injectResults) => {
      // guard against undefined / empty result
      if (!injectResults || !injectResults.length || !injectResults[0].result) {
        document.getElementById('analysisResults').textContent =
          'Error: Could not retrieve page text for readability check.';
        return;
      }

      const { text } = injectResults[0].result;
      const grade = calculateFleschKincaid(text);
      const rec = buildReadabilityRecommendations(text, grade, 6);
      const analysisEl = document.getElementById('analysisResults');

      analysisEl.innerHTML = `Flesch-Kincaid Grade Level: <b>${grade}</b>`;

      const old = document.getElementById('readabilityRecommendations');
      if (old) old.remove();

      const section = document.createElement('div');
      section.id = 'readabilityRecommendations';

      const longestHtml = rec.longestSentences.length
        ? '<details style="margin-top:8px;"><summary>Longest sentences (consider splitting)</summary><ol style="margin:8px 0 0 18px;">' +
          rec.longestSentences
            .map(s => `<li><b>${s.words} words</b>: ${esc(s.sentence.slice(0, 220))}${s.sentence.length > 220 ? '…' : ''}</li>`)
            .join('') +
          '</ol></details>'
        : '';

      const complexHtml = rec.topComplexWords.length
        ? '<details style="margin-top:8px;"><summary>Common complex words (consider simpler alternatives)</summary><ul style="margin:8px 0 0 18px;">' +
          rec.topComplexWords
            .map(w => `<li>${esc(w.word)} (${w.count})</li>`)
            .join('') +
          '</ul></details>'
        : '';

      section.innerHTML = `
        <div style="margin-top:8px;">
          <b>Recommendations to lower reading level</b>
          <ul style="margin:8px 0 0 18px;">
            ${rec.recommendations.map(r => `<li>${esc(r)}</li>`).join('')}
          </ul>
          <div style="margin-top:8px; font-size: 12px;">
            Stats: ${rec.totalWords} words, ${rec.totalSentences} sentences, ${rec.avgWordsPerSentence.toFixed(1)} words/sentence, ${(rec.complexWordRatio * 100).toFixed(1)}% complex words.
          </div>
          ${longestHtml}
          ${complexHtml}
        </div>
      `;

      analysisEl.parentElement.appendChild(section);
    });
  });
};

  // --- Check Number of Broken Links ---
  document.getElementById('checkBrokenLinks').onclick = () => {
  document.getElementById('analysisResults').innerHTML = 'Checking for broken links...';
  chrome.tabs.query({active: true, currentWindow: true}, tabs => {
    chrome.scripting.executeScript({
      target: {tabId: tabs[0].id},
      func: async () => {
        function getLinks(el) {
          return Array.from(el.querySelectorAll('a[href]'))
            .filter(a => !a.closest('#a11y-panel'))
            .map(a => a.href)
            .filter(h => h.startsWith('http'))
            .slice(0,25);
        }
        const broken = [];
        const links = getLinks(document.body);
        await Promise.all(links.map(async url => {
          try {
            const resp = await fetch(url, {method:'HEAD', mode:'no-cors'});
            if (resp.status >= 400) broken.push(url);
          } catch {
            broken.push(url);
          }
        }));
        return {broken, total: links.length};
      }
    }, results => {
      const {broken, total} = results[0].result;
      let html = `Broken links found: <b>${broken.length}</b> out of ${total} checked.<br>`;
      if (broken.length) {
        html += '<details><summary>Show Broken Links</summary><ul>' +
          broken.map(h=>`<li><a href="${h}" target="_blank">${h}</a></li>`).join('') +
          '</ul></details>';
      }
      document.getElementById('analysisResults').innerHTML = html;
    });
  });
};

}); // End of DOMContentLoaded event listener
