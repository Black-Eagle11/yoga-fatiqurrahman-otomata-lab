import 'package:ditonton/data/models/tv_model.dart';
import 'package:ditonton/domain/entities/tv.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  const tTvModel = TvModel(
    backdropPath: 'backdropPath',
    firstAirDate: 'firstAirDate',
    genreIds: [1, 2, 3],
    id: 1,
    name: 'name',
    originCountry: ['US'],
    originalLanguage: 'en',
    originalName: 'originalName',
    overview: 'overview',
    popularity: 1.0,
    posterPath: 'posterPath',
    voteAverage: 1.0,
    voteCount: 1,
  );

  const tTv = Tv(
    backdropPath: 'backdropPath',
    firstAirDate: 'firstAirDate',
    genreIds: [1, 2, 3],
    id: 1,
    name: 'name',
    originCountry: ['US'],
    originalLanguage: 'en',
    originalName: 'originalName',
    overview: 'overview',
    popularity: 1.0,
    posterPath: 'posterPath',
    voteAverage: 1.0,
    voteCount: 1,
  );

  group('TvModel', () {
    test('should be a subclass of Tv entity', () {
      final result = tTvModel.toEntity();
      expect(result, tTv);
    });

    test('should support value equality (Equatable)', () {
      const another = TvModel(
        backdropPath: 'backdropPath',
        firstAirDate: 'firstAirDate',
        genreIds: [1, 2, 3],
        id: 1,
        name: 'name',
        originCountry: ['US'],
        originalLanguage: 'en',
        originalName: 'originalName',
        overview: 'overview',
        popularity: 1.0,
        posterPath: 'posterPath',
        voteAverage: 1.0,
        voteCount: 1,
      );

      expect(tTvModel, another);
      // akses props biar getter props ke-cover
      expect(tTvModel.props, equals(another.props));
    });

    group('fromJson', () {
      test('should return a valid model from JSON', () {
        final jsonMap = <String, dynamic>{
          'backdrop_path': 'backdropPath',
          'first_air_date': 'firstAirDate',
          'genre_ids': [1, 2, 3],
          'id': 1,
          'name': 'name',
          'origin_country': ['US'],
          'original_language': 'en',
          'original_name': 'originalName',
          'overview': 'overview',
          'popularity': 1.0,
          'poster_path': 'posterPath',
          'vote_average': 1.0,
          'vote_count': 1,
        };

        final result = TvModel.fromJson(jsonMap);
        expect(result, tTvModel);
      });

      test('should handle null name and missing origin_country', () {
        final jsonMap = <String, dynamic>{
          'backdrop_path': 'backdropPath',
          'first_air_date': 'firstAirDate',
          'genre_ids': [1, 2, 3],
          'id': 1,
          'name': null, // should default to ''
          // origin_country omitted -> should become []
          'original_language': 'en',
          'original_name': 'originalName',
          'overview': 'overview',
          'popularity': 1.0,
          'poster_path': 'posterPath',
          'vote_average': 1.0,
          'vote_count': 1,
        };

        final result = TvModel.fromJson(jsonMap);

        const expected = TvModel(
          backdropPath: 'backdropPath',
          firstAirDate: 'firstAirDate',
          genreIds: [1, 2, 3],
          id: 1,
          name: '',
          originCountry: [],
          originalLanguage: 'en',
          originalName: 'originalName',
          overview: 'overview',
          popularity: 1.0,
          posterPath: 'posterPath',
          voteAverage: 1.0,
          voteCount: 1,
        );

        expect(result, expected);
      });
    });

    group('toJson', () {
      test('should return a JSON map containing proper data', () {
        final result = tTvModel.toJson();
        expect(result, <String, dynamic>{
          'backdrop_path': 'backdropPath',
          'first_air_date': 'firstAirDate',
          'genre_ids': [1, 2, 3],
          'id': 1,
          'name': 'name',
          'origin_country': ['US'],
          'original_language': 'en',
          'original_name': 'originalName',
          'overview': 'overview',
          'popularity': 1.0,
          'poster_path': 'posterPath',
          'vote_average': 1.0,
          'vote_count': 1,
        });
      });
    });
  });
}
