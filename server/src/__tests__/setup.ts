// Silence console.error during tests
jest.spyOn(console, "error").mockImplementation(() => {});
process.env.JWT_SECRET = "test-secret-for-jest";
process.env.NODE_ENV = "test";
