---
markall: 1.0
title: HTML software manual
---

<article lang="en">
  <h1>Reading a sensor log</h1>
  <p>This tutorial builds a two-column summary from three simulated measurements. It runs entirely on paper or in a local Python interpreter.</p>
  <section>
    <h2>Input contract</h2>
    <table>
      <caption>Required columns</caption>
      <thead><tr><th>Name</th><th>Type</th><th>Example</th></tr></thead>
      <tbody><tr><td><code>hour</code></td><td>Integer, 0 through 23</td><td>19</td></tr>
      <tr><td><code>temp_c</code></td><td>Decimal in °C</td><td>22.0</td></tr></tbody>
    </table>
    <p>Keep the original rows. Sort a copy by hour before using the first and last values.</p>
  </section>
  <section>
    <h2>Worked example</h2>
    <pre><code>rows = [(19, 22.0), (20, 18.0), (21, 16.0)]
start, end = sorted(rows)[::len(rows)-1]
hours = end[0] - start[0]
if hours == 0:
    raise ValueError("Need distinct times")
rate = (end[1] - start[1]) / hours
print(hours, rate)</code></pre>
    <h3>Expected output</h3>
    <pre><code>2 -3.0</code></pre>
    <p>The first number is elapsed hours. The negative sign on the second number indicates cooling.</p>
  </section>
  <aside class="callout"><h2>Boundary cases</h2>
    <ul><li>Reject inputs with fewer than two rows before indexing.</li><li>Use full dates when crossing midnight.</li><li>Record missing values separately from a measured zero.</li></ul>
  </aside>
  <section><h2>Review</h2><p>Reverse the input order and check that the output stays the same. Compare the result with the <a href="11%20HTML%20field%20report.ma">field report</a>.</p></section>
</article>
