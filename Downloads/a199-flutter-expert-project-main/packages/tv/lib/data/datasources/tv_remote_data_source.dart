// lib/data/datasources/tv_remote_data_source.dart

import 'dart:convert';

import 'package:ditonton/common/exception.dart';
import 'package:ditonton/data/models/season_detail_model.dart';
import 'package:ditonton/data/models/tv_detail_model.dart';
import 'package:ditonton/data/models/tv_model.dart';
import 'package:ditonton/data/models/tv_response.dart';
import 'package:http/http.dart' as http;

abstract class TvRemoteDataSource {
  Future<List<TvModel>> getNowPlayingTv();
  Future<List<TvModel>> getPopularTv();
  Future<List<TvModel>> getTopRatedTv();

  Future<TvDetailResponse> getTvDetail(int id);
  Future<List<TvModel>> getTvRecommendations(int id);

  Future<List<TvModel>> searchTv(String query);

  // Optional (buat fitur season & episode detail)
  Future<SeasonDetailModel> getSeasonDetail({
    required int tvId,
    required int seasonNumber,
  });
}

class TvRemoteDataSourceImpl implements TvRemoteDataSource {
  // NOTE: Idealnya apiKey jangan hardcode (pakai --dart-define / env),
  // tapi untuk kebutuhan submission Ditonton biasanya masih pakai ini.
  static const String _apiKey = '2174d146bb9c0eab47529b2e77d6b526';
  static const String _baseUrl = 'https://api.themoviedb.org/3';

  final http.Client client;

  TvRemoteDataSourceImpl({required this.client});

  Uri _uri(String path, [Map<String, String>? query]) {
    final base = Uri.parse('$_baseUrl$path');
    final params = <String, String>{'api_key': _apiKey, ...?query};
    return base.replace(queryParameters: params);
  }

  List<TvModel> _parseTvList(String body) {
    return TvResponse.fromJson(json.decode(body)).tvList;
  }

  @override
  Future<List<TvModel>> getNowPlayingTv() async {
    // "On The Air" untuk TV
    final response = await client.get(_uri('/tv/on_the_air'));

    if (response.statusCode == 200) {
      return _parseTvList(response.body);
    }
    throw ServerException();
  }

  @override
  Future<List<TvModel>> getPopularTv() async {
    final response = await client.get(_uri('/tv/popular'));

    if (response.statusCode == 200) {
      return _parseTvList(response.body);
    }
    throw ServerException();
  }

  @override
  Future<List<TvModel>> getTopRatedTv() async {
    final response = await client.get(_uri('/tv/top_rated'));

    if (response.statusCode == 200) {
      return _parseTvList(response.body);
    }
    throw ServerException();
  }

  @override
  Future<TvDetailResponse> getTvDetail(int id) async {
    final response = await client.get(_uri('/tv/$id'));

    if (response.statusCode == 200) {
      return TvDetailResponse.fromJson(json.decode(response.body));
    }
    throw ServerException();
  }

  @override
  Future<List<TvModel>> getTvRecommendations(int id) async {
    final response = await client.get(_uri('/tv/$id/recommendations'));

    if (response.statusCode == 200) {
      return _parseTvList(response.body);
    }
    throw ServerException();
  }

  @override
  Future<List<TvModel>> searchTv(String query) async {
    // IMPORTANT: query harus di-encode aman (spasi, simbol, dll)
    final response = await client.get(
      _uri('/search/tv', {'query': query}),
    );

    if (response.statusCode == 200) {
      return _parseTvList(response.body);
    }
    throw ServerException();
  }

  @override
  Future<SeasonDetailModel> getSeasonDetail({
    required int tvId,
    required int seasonNumber,
  }) async {
    final response = await client.get(
      _uri('/tv/$tvId/season/$seasonNumber'),
    );

    if (response.statusCode == 200) {
      return SeasonDetailModel.fromJson(json.decode(response.body));
    }
    throw ServerException();
  }
}
