import 'dart:convert';

import 'package:ditonton/common/exception.dart';
import 'package:ditonton/data/datasources/tv_remote_data_source.dart';
import 'package:ditonton/data/models/season_detail_model.dart';
import 'package:ditonton/data/models/tv_detail_model.dart';
import 'package:ditonton/data/models/tv_response.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:mockito/mockito.dart';

import '../../helpers/test_helper.mocks.dart';
import '../../json_reader.dart';

void main() {
  const apiKey = '2174d146bb9c0eab47529b2e77d6b526';
  const baseUrl = 'https://api.themoviedb.org/3';

  late TvRemoteDataSourceImpl dataSource;
  late MockHttpClient mockHttpClient;

  setUp(() {
    mockHttpClient = MockHttpClient();
    dataSource = TvRemoteDataSourceImpl(client: mockHttpClient);
  });

  group('get Now Playing Tv (On The Air)', () {
    final tTvList = TvResponse.fromJson(
      json.decode(readJson('dummy_data/on_the_air_tv.json'))
          as Map<String, dynamic>,
    ).tvList;

    test('should return list of TvModel when the response code is 200', () async {
      final uri = Uri.parse('$baseUrl/tv/on_the_air?api_key=$apiKey');

      when(mockHttpClient.get(uri)).thenAnswer(
        (_) async => http.Response(readJson('dummy_data/on_the_air_tv.json'), 200),
      );

      final result = await dataSource.getNowPlayingTv();

      expect(result, equals(tTvList));
      verify(mockHttpClient.get(uri)).called(1);
    });

    test('should throw ServerException when the response code is not 200', () async {
      final uri = Uri.parse('$baseUrl/tv/on_the_air?api_key=$apiKey');

      when(mockHttpClient.get(uri)).thenAnswer((_) async => http.Response('Not Found', 404));

      final call = dataSource.getNowPlayingTv();

      expect(() => call, throwsA(isA<ServerException>()));
    });
  });

  group('get Popular Tv', () {
    final tTvList = TvResponse.fromJson(
      json.decode(readJson('dummy_data/popular_tv.json')) as Map<String, dynamic>,
    ).tvList;

    test('should return list of TvModel when the response code is 200', () async {
      final uri = Uri.parse('$baseUrl/tv/popular?api_key=$apiKey');

      when(mockHttpClient.get(uri)).thenAnswer(
        (_) async => http.Response(readJson('dummy_data/popular_tv.json'), 200),
      );

      final result = await dataSource.getPopularTv();

      expect(result, equals(tTvList));
      verify(mockHttpClient.get(uri)).called(1);
    });

    test('should throw ServerException when the response code is not 200', () async {
      final uri = Uri.parse('$baseUrl/tv/popular?api_key=$apiKey');

      when(mockHttpClient.get(uri)).thenAnswer((_) async => http.Response('Not Found', 404));

      final call = dataSource.getPopularTv();

      expect(() => call, throwsA(isA<ServerException>()));
    });
  });

  group('get Top Rated Tv', () {
    final tTvList = TvResponse.fromJson(
      json.decode(readJson('dummy_data/top_rated_tv.json')) as Map<String, dynamic>,
    ).tvList;

    test('should return list of TvModel when the response code is 200', () async {
      final uri = Uri.parse('$baseUrl/tv/top_rated?api_key=$apiKey');

      when(mockHttpClient.get(uri)).thenAnswer(
        (_) async => http.Response(readJson('dummy_data/top_rated_tv.json'), 200),
      );

      final result = await dataSource.getTopRatedTv();

      expect(result, equals(tTvList));
      verify(mockHttpClient.get(uri)).called(1);
    });

    test('should throw ServerException when the response code is not 200', () async {
      final uri = Uri.parse('$baseUrl/tv/top_rated?api_key=$apiKey');

      when(mockHttpClient.get(uri)).thenAnswer((_) async => http.Response('Not Found', 404));

      final call = dataSource.getTopRatedTv();

      expect(() => call, throwsA(isA<ServerException>()));
    });
  });

  group('get Tv Detail', () {
    const tId = 1;

    final tTvDetail = TvDetailResponse.fromJson(
      json.decode(readJson('dummy_data/tv_detail.json')) as Map<String, dynamic>,
    );

    test('should return TvDetailResponse when the response code is 200', () async {
      final uri = Uri.parse('$baseUrl/tv/$tId?api_key=$apiKey');

      when(mockHttpClient.get(uri)).thenAnswer(
        (_) async => http.Response(readJson('dummy_data/tv_detail.json'), 200),
      );

      final result = await dataSource.getTvDetail(tId);

      expect(result, equals(tTvDetail));
      verify(mockHttpClient.get(uri)).called(1);
    });

    test('should throw ServerException when the response code is not 200', () async {
      final uri = Uri.parse('$baseUrl/tv/$tId?api_key=$apiKey');

      when(mockHttpClient.get(uri)).thenAnswer((_) async => http.Response('Not Found', 404));

      final call = dataSource.getTvDetail(tId);

      expect(() => call, throwsA(isA<ServerException>()));
    });
  });

  group('get Tv Recommendations', () {
    const tId = 1;

    final tTvList = TvResponse.fromJson(
      json.decode(readJson('dummy_data/tv_recommendations.json')) as Map<String, dynamic>,
    ).tvList;

    test('should return list of TvModel when the response code is 200', () async {
      final uri = Uri.parse('$baseUrl/tv/$tId/recommendations?api_key=$apiKey');

      when(mockHttpClient.get(uri)).thenAnswer(
        (_) async => http.Response(readJson('dummy_data/tv_recommendations.json'), 200),
      );

      final result = await dataSource.getTvRecommendations(tId);

      expect(result, equals(tTvList));
      verify(mockHttpClient.get(uri)).called(1);
    });

    test('should throw ServerException when the response code is not 200', () async {
      final uri = Uri.parse('$baseUrl/tv/$tId/recommendations?api_key=$apiKey');

      when(mockHttpClient.get(uri)).thenAnswer((_) async => http.Response('Not Found', 404));

      final call = dataSource.getTvRecommendations(tId);

      expect(() => call, throwsA(isA<ServerException>()));
    });
  });

  group('search Tv', () {
    const tQuery = 'Spider Man';

    final tSearchResult = TvResponse.fromJson(
      json.decode(readJson('dummy_data/search_tv.json')) as Map<String, dynamic>,
    ).tvList;

    test('should return list of TvModel when the response code is 200', () async {
      // IMPORTANT: Uri query encoding => space becomes '+'
      final expectedUri =
          Uri.parse('$baseUrl/search/tv?api_key=$apiKey&query=Spider+Man');

      // Stub pakai any biar gak kejebak mismatch Uri encoding
      when(mockHttpClient.get(any)).thenAnswer(
        (_) async => http.Response(readJson('dummy_data/search_tv.json'), 200),
      );

      final result = await dataSource.searchTv(tQuery);

      expect(result, equals(tSearchResult));
      verify(mockHttpClient.get(expectedUri)).called(1);
    });

    test('should throw ServerException when the response code is not 200', () async {
      final expectedUri =
          Uri.parse('$baseUrl/search/tv?api_key=$apiKey&query=Spider+Man');

      when(mockHttpClient.get(any))
          .thenAnswer((_) async => http.Response('Not Found', 404));

      final call = dataSource.searchTv(tQuery);

      expect(() => call, throwsA(isA<ServerException>()));
      verify(mockHttpClient.get(expectedUri)).called(1);
    });
  });

  group('get Season Detail', () {
    const tvId = 1;
    const seasonNumber = 1;

    final tSeasonDetail = SeasonDetailModel.fromJson(
      json.decode(readJson('dummy_data/tv_season_detail.json')) as Map<String, dynamic>,
    );

    test('should return SeasonDetailModel when the response code is 200', () async {
      final uri = Uri.parse('$baseUrl/tv/$tvId/season/$seasonNumber?api_key=$apiKey');

      when(mockHttpClient.get(uri)).thenAnswer(
        (_) async => http.Response(readJson('dummy_data/tv_season_detail.json'), 200),
      );

      final result = await dataSource.getSeasonDetail(
        tvId: tvId,
        seasonNumber: seasonNumber,
      );

      expect(result, equals(tSeasonDetail));
      verify(mockHttpClient.get(uri)).called(1);
    });

    test('should throw ServerException when the response code is not 200', () async {
      final uri = Uri.parse('$baseUrl/tv/$tvId/season/$seasonNumber?api_key=$apiKey');

      when(mockHttpClient.get(uri)).thenAnswer((_) async => http.Response('Not Found', 404));

      final call = dataSource.getSeasonDetail(
        tvId: tvId,
        seasonNumber: seasonNumber,
      );

      expect(() => call, throwsA(isA<ServerException>()));
    });
  });
}
