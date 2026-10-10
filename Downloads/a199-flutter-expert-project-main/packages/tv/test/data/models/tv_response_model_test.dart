import 'dart:convert';

import 'package:ditonton/data/models/tv_model.dart';
import 'package:ditonton/data/models/tv_response.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../json_reader.dart';

void main() {
  const tTvModel = TvModel(
    backdropPath: '/path.jpg',
    firstAirDate: '2021-04-05',
    genreIds: [1, 2, 3, 4],
    id: 1,
    name: 'Title',
    originCountry: ['US'],
    originalLanguage: 'en',
    originalName: 'Original Title',
    overview: 'Overview',
    popularity: 1.0,
    posterPath: '/path.jpg',
    voteAverage: 1.0,
    voteCount: 1,
  );

  const tTvResponseModel = TvResponse(
    tvList: <TvModel>[tTvModel],
  );

  group('fromJson', () {
    test('should return a valid model from JSON (on_the_air_tv.json)', () {
      final Map<String, dynamic> jsonMap =
          json.decode(readJson('dummy_data/on_the_air_tv.json'))
              as Map<String, dynamic>;

      final result = TvResponse.fromJson(jsonMap);

      expect(result, tTvResponseModel);
    });

    test('should filter out items with null poster_path', () {
      final Map<String, dynamic> jsonMap = <String, dynamic>{
        'results': [
          {
            'backdrop_path': '/path.jpg',
            'first_air_date': '2021-04-05',
            'genre_ids': [1, 2, 3, 4],
            'id': 1,
            'name': 'Title',
            'origin_country': ['US'],
            'original_language': 'en',
            'original_name': 'Original Title',
            'overview': 'Overview',
            'popularity': 1.0,
            'poster_path': '/path.jpg',
            'vote_average': 1.0,
            'vote_count': 1,
          },
          {
            'backdrop_path': '/path2.jpg',
            'first_air_date': '2021-04-06',
            'genre_ids': [1],
            'id': 2,
            'name': 'No Poster',
            'origin_country': ['US'],
            'original_language': 'en',
            'original_name': 'No Poster',
            'overview': 'Overview',
            'popularity': 1.0,
            'poster_path': null, // should be filtered out
            'vote_average': 1.0,
            'vote_count': 1,
          }
        ],
      };

      final result = TvResponse.fromJson(jsonMap);

      expect(result.tvList.length, 1);
      expect(result, const TvResponse(tvList: <TvModel>[tTvModel]));
    });
  });

  group('toJson', () {
    test('should return a JSON map containing proper data', () {
      final result = tTvResponseModel.toJson();

      const expectedJsonMap = {
        'results': [
          {
            'backdrop_path': '/path.jpg',
            'first_air_date': '2021-04-05',
            'genre_ids': [1, 2, 3, 4],
            'id': 1,
            'name': 'Title',
            'origin_country': ['US'],
            'original_language': 'en',
            'original_name': 'Original Title',
            'overview': 'Overview',
            'popularity': 1.0,
            'poster_path': '/path.jpg',
            'vote_average': 1.0,
            'vote_count': 1,
          }
        ],
      };

      expect(result, expectedJsonMap);
    });
  });

  test('Equatable props should make two instances equal', () {
    const same = TvResponse(tvList: <TvModel>[tTvModel]);

    expect(same, tTvResponseModel);
    expect(same.hashCode, tTvResponseModel.hashCode);

    // akses props biar getter props ke-cover
    expect(same.props, tTvResponseModel.props);
  });
}
