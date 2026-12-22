SELECT region, count(*) AS orders, sum(cents) AS total_cents FROM orders GROUP BY region ORDER BY region;
