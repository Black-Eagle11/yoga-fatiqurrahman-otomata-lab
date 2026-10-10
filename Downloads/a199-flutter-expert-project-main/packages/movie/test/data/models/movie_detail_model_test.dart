import 'dart:convert';

import 'package:ditonton/data/models/genre_model.dart';
import 'package:ditonton/data/models/movie_detail_model.dart';
import 'package:ditonton/domain/entities/genre.dart';
import 'package:ditonton/domain/entities/movie_detail.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../json_reader.dart';

void main() {
  const tGenreModel = GenreModel(id: 1, name: 'Action');
  const tGenreEntity = Genre(id: 1, name: 'Action');

  const tMovieDetailModel = MovieDetailResponse(
    adult: false,
    backdropPath: '/path.jpg',
    budget: 100,
    genres: <GenreModel>[tGenreModel],
    homepage: 'https://google.com',
    id: 1,
    imdbId: 'imdb1',
    originalLanguage: 'en',
    originalTitle: 'Original Title',
    overview: 'Overview',
    popularity: 1.0,
    posterPath: '/poster.jpg',
    releaseDate: '2020-05-05',
    revenue: 12000,
    runtime: 120,
    status: 'Released',
    tagline: 'Tagline',
    title: 'Title',
    video: false,
    voteAverage: 8.0,
    voteCount: 10,
  );

  const tMovieDetailEntity = MovieDetail(
    adult: false,
    backdropPath: '/path.jpg',
    genres: <Genre>[tGenreEntity],
    id: 1,
    originalTitle: 'Original Title',
    overview: 'Overview',
    posterPath: '/poster.jpg',
    releaseDate: '2020-05-05',
    runtime: 120,
    title: 'Title',
    voteAverage: 8.0,
    voteCount: 10,
  );

  group('MovieDetailResponse Model', () {
    test('should be a subclass of MovieDetail entity', () {
      final result = tMovieDetailModel.toEntity();
      expect(result, tMovieDetailEntity);
    });

    group('fromJson', () {
      test('should return a valid model from JSON map', () {
        const Map<String, dynamic> jsonMap = <String, dynamic>{
          'adult': false,
          'backdrop_path': '/path.jpg',
          'budget': 100,
          'genres': [
            {'id': 1, 'name': 'Action'}
          ],
          'homepage': 'https://google.com',
          'id': 1,
          'imdb_id': 'imdb1',
          'original_language': 'en',
          'original_title': 'Original Title',
          'overview': 'Overview',
          'popularity': 1.0,
          'poster_path': '/poster.jpg',
          'release_date': '2020-05-05',
          'revenue': 12000,
          'runtime': 120,
          'status': 'Released',
          'tagline': 'Tagline',
          'title': 'Title',
          'video': false,
          'vote_average': 8.0,
          'vote_count': 10,
        };

        final result = MovieDetailResponse.fromJson(jsonMap);
        expect(result, tMovieDetailModel);
      });

      test('should parse from dummy json file (movie_detail.json)', () {
        final Map<String, dynamic> jsonMap =
            json.decode(readJson('dummy_data/movie_detail.json'))
                as Map<String, dynamic>;

        final result = MovieDetailResponse.fromJson(jsonMap);

        // minimal assertions biar gak brittle
        expect(result.id, 1);
        expect(result.title, 'Title');
        expect(result.genres, const <GenreModel>[GenreModel(id: 1, name: 'Action')]);
      });

      test('should handle num -> double (popularity & vote_average)', () {
        const Map<String, dynamic> jsonMap = <String, dynamic>{
          'adult': false,
          'backdrop_path': '/path.jpg',
          'budget': 100,
          'genres': [
            {'id': 1, 'name': 'Action'}
          ],
          'homepage': 'https://google.com',
          'id': 1,
          'imdb_id': 'imdb1',
          'original_language': 'en',
          'original_title': 'Original Title',
          'overview': 'Overview',
          'popularity': 1, // int
          'poster_path': '/poster.jpg',
          'release_date': '2020-05-05',
          'revenue': 12000,
          'runtime': 120,
          'status': 'Released',
          'tagline': 'Tagline',
          'title': 'Title',
          'video': false,
          'vote_average': 8, // int
          'vote_count': 10,
        };

        final result = MovieDetailResponse.fromJson(jsonMap);
        expect(result.popularity, 1.0);
        expect(result.voteAverage, 8.0);
      });
    });

    group('toJson', () {
      test('should return a JSON map containing proper data', () {
        final result = tMovieDetailModel.toJson();

        const expectedJsonMap = <String, dynamic>{
          'adult': false,
          'backdrop_path': '/path.jpg',
          'budget': 100,
          'genres': [
            {'id': 1, 'name': 'Action'}
          ],
          'homepage': 'https://google.com',
          'id': 1,
          'imdb_id': 'imdb1',
          'original_language': 'en',
          'original_title': 'Original Title',
          'overview': 'Overview',
          'popularity': 1.0,
          'poster_path': '/poster.jpg',
          'release_date': '2020-05-05',
          'revenue': 12000,
          'runtime': 120,
          'status': 'Released',
          'tagline': 'Tagline',
          'title': 'Title',
          'video': false,
          'vote_average': 8.0,
          'vote_count': 10,
        };

        expect(result, expectedJsonMap);
      });
    });

    test('Equatable props should make two instances equal', () {
      const same = MovieDetailResponse(
        adult: false,
        backdropPath: '/path.jpg',
        budget: 100,
        genres: <GenreModel>[GenreModel(id: 1, name: 'Action')],
        homepage: 'https://google.com',
        id: 1,
        imdbId: 'imdb1',
        originalLanguage: 'en',
        originalTitle: 'Original Title',
        overview: 'Overview',
        popularity: 1.0,
        posterPath: '/poster.jpg',
        releaseDate: '2020-05-05',
        revenue: 12000,
        runtime: 120,
        status: 'Released',
        tagline: 'Tagline',
        title: 'Title',
        video: false,
        voteAverage: 8.0,
        voteCount: 10,
      );

      expect(same, tMovieDetailModel);
      expect(same.hashCode, tMovieDetailModel.hashCode);
    });

    test('nullable fields should allow null', () {
      const modelWithNulls = MovieDetailResponse(
        adult: false,
        backdropPath: null,
        budget: 0,
        genres: <GenreModel>[GenreModel(id: 1, name: 'Action')],
        homepage: '',
        id: 2,
        imdbId: null,
        originalLanguage: 'en',
        originalTitle: 'X',
        overview: 'Y',
        popularity: 0.0,
        posterPath: '/p.jpg',
        releaseDate: '2020-01-01',
        revenue: 0,
        runtime: 0,
        status: '',
        tagline: '',
        title: 'T',
        video: false,
        voteAverage: 0.0,
        voteCount: 0,
      );

      final jsonMap = modelWithNulls.toJson();
      expect(jsonMap['backdrop_path'], null);
      expect(jsonMap['imdb_id'], null);

      final back = MovieDetailResponse.fromJson(jsonMap);
      expect(back, modelWithNulls);
    });
  });
}
