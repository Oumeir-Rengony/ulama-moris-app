import { ApiError, getJson, isNotFound, NetworkError, nullToUndefined } from '@/features/api/api-client';
import {
  answerFetchWith,
  failFetchWithNoConnection,
  failFetchWithNoConnectionInBrowser,
  fetchedPaths,
  testApiBaseUrl,
} from '@/test-utils/fake-fetch';

describe('getJson', () => {
  it('asks the base URL for the path and returns the JSON body', async () => {
    answerFetchWith(() => ({ status: 200, body: { hello: 'world' } }));

    const body = await getJson('/events?page=1');

    expect(body).toEqual({ hello: 'world' });
    expect(global.fetch).toHaveBeenCalledWith(`${testApiBaseUrl}/events?page=1`);
    expect(fetchedPaths()).toEqual(['/events?page=1']);
  });

  it('throws an ApiError carrying the status and the API error text', async () => {
    answerFetchWith(() => ({ status: 400, body: { error: 'Unknown type "international"' } }));

    const request = getJson('/lectures?type=international');

    await expect(request).rejects.toBeInstanceOf(ApiError);
    await expect(request).rejects.toMatchObject({ status: 400, message: 'API 400: Unknown type "international"' });
  });

  it('still throws with the status when the error body is not JSON', async () => {
    process.env.EXPO_PUBLIC_API_URL = testApiBaseUrl;
    global.fetch = jest.fn(async () => {
      const response = {
        ok: false,
        status: 502,
        json: async () => {
          throw new SyntaxError('Unexpected token <');
        },
      };
      return response as unknown as Response;
    }) as typeof fetch;

    await expect(getJson('/lectures')).rejects.toMatchObject({ status: 502, message: 'API 502: Request failed with status 502' });
  });

  it('throws a NetworkError when Expo’s fetch fails with no connection (a plain Error)', async () => {
    failFetchWithNoConnection();

    const request = getJson('/lectures');

    await expect(request).rejects.toBeInstanceOf(NetworkError);
    await expect(request).rejects.toThrow('Network error: fetch failed: Unable to resolve host');
  });

  it('throws a NetworkError when the browser’s fetch fails with no connection (a TypeError)', async () => {
    failFetchWithNoConnectionInBrowser();

    const request = getJson('/lectures');

    await expect(request).rejects.toBeInstanceOf(NetworkError);
    await expect(request).rejects.toThrow('Network error: Failed to fetch');
  });

  it('explains how to fix a missing base URL', async () => {
    answerFetchWith(() => ({ status: 200, body: {} }));
    delete process.env.EXPO_PUBLIC_API_URL;

    await expect(getJson('/lectures')).rejects.toThrow('EXPO_PUBLIC_API_URL is not set');
  });
});

describe('isNotFound', () => {
  it('is true only for the API’s 404', () => {
    expect(isNotFound(new ApiError(404, 'Lecture not found'))).toBe(true);
    expect(isNotFound(new ApiError(500, 'Failed'))).toBe(false);
    expect(isNotFound(new NetworkError(new Error('fetch failed')))).toBe(false);
  });
});

describe('nullToUndefined', () => {
  it('turns null into undefined and keeps every other value', () => {
    expect(nullToUndefined(null)).toBeUndefined();
    expect(nullToUndefined('')).toBe('');
    expect(nullToUndefined(0)).toBe(0);
  });
});
