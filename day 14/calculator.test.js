const add = require('./calculator');

test("Addition of two numbers", () => {
    expect(add(1, 2)).toBe(3);
} )